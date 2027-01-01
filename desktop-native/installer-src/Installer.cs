using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace GitAppStoreSetup
{
    /// <summary>
    /// Git App-Store 单文件安装器（.NET Framework 自带 WinForms，不依赖任何额外运行时，C# 5 兼容）。
    /// 结构：安装器 exe + zip 负载 + 16 字节尾部（"GASPKG01" + 负载长度）。
    /// 双击 → 进度条 → 解压安装 → 直接启动，全程不询问任何选项。
    /// </summary>
    internal static class Program
    {
        private const string Magic = "GASPKG01";
        private const string Version = "1.4.1";
        private const string AppExeName = "GitAppStore.exe";

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            var form = new Form();
            form.Text = "Git App-Store 安装";
            form.ClientSize = new Size(420, 120);
            form.FormBorderStyle = FormBorderStyle.FixedDialog;
            form.StartPosition = FormStartPosition.CenterScreen;
            form.MaximizeBox = false;
            form.MinimizeBox = false;
            form.ShowIcon = false;
            form.BackColor = Color.FromArgb(255, 251, 240);

            var title = new Label();
            title.Text = "正在安装 Git App-Store " + Version;
            title.Left = 22; title.Top = 22; title.Width = 376; title.Height = 26;
            title.Font = new Font("Microsoft YaHei UI", 10f, FontStyle.Bold);
            title.ForeColor = Color.FromArgb(60, 45, 10);

            var bar = new ProgressBar();
            bar.Left = 22; bar.Top = 60; bar.Width = 376; bar.Height = 18;
            bar.Minimum = 0; bar.Maximum = 100;

            var tip = new Label();
            tip.Text = "准备中…";
            tip.Left = 22; tip.Top = 86; tip.Width = 376; tip.Height = 22;
            tip.Font = new Font("Microsoft YaHei UI", 9f);
            tip.ForeColor = Color.FromArgb(90, 70, 30);

            form.Controls.Add(title);
            form.Controls.Add(bar);
            form.Controls.Add(tip);

            var error = string.Empty;
            form.Shown += delegate
            {
                var worker = new Thread(delegate()
                {
                    try { Install(bar, tip); }
                    catch (Exception ex) { error = ex.Message; }
                });
                worker.IsBackground = true;
                worker.SetApartmentState(ApartmentState.STA);
                worker.Start();
                while (worker.IsAlive)
                {
                    Application.DoEvents();
                    Thread.Sleep(40);
                }
                if (!string.IsNullOrEmpty(error))
                {
                    MessageBox.Show("安装失败：" + error, "Git App-Store", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    form.Close();
                    return;
                }
                form.Close();
            };

            Application.Run(form);
        }

        private static void Install(ProgressBar bar, Label tip)
        {
            var selfPath = Assembly.GetExecutingAssembly().Location;
            var payloadZip = Path.Combine(Path.GetTempPath(), "gas-payload-" + Guid.NewGuid().ToString("N") + ".zip");
            var stage = Path.Combine(Path.GetTempPath(), "gas-stage-" + Guid.NewGuid().ToString("N"));

            try
            {
                tip.Text = "正在解压安装文件…";
                ExtractPayload(selfPath, payloadZip, bar);
                ZipFile.ExtractToDirectory(payloadZip, stage);

                var target = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "GitAppStore");

                tip.Text = "正在结束旧版本进程…";
                bar.Value = 92;
                var running = Process.GetProcessesByName("GitAppStore");
                foreach (var p in running)
                {
                    try { p.Kill(); p.WaitForExit(3000); } catch { }
                }

                tip.Text = "正在复制程序文件…";
                Directory.CreateDirectory(target);
                var dstExe = Path.Combine(target, AppExeName);
                File.Copy(Path.Combine(stage, AppExeName), dstExe, true);
                var srcUn = Path.Combine(stage, "uninstall.ps1");
                if (File.Exists(srcUn)) File.Copy(srcUn, Path.Combine(target, "uninstall.ps1"), true);

                tip.Text = "正在创建快捷方式…";
                bar.Value = 95;
                CreateShortcuts(dstExe, target);

                tip.Text = "正在写入卸载信息…";
                WriteUninstallKey(target, dstExe);

                bar.Value = 100;
                tip.Text = "安装完成，正在启动…";
                var psi = new ProcessStartInfo(dstExe);
                psi.UseShellExecute = true;
                psi.WorkingDirectory = target;
                Process.Start(psi);
            }
            finally
            {
                TryDelete(payloadZip);
                TryDeleteDir(stage);
            }
        }

        private static void ExtractPayload(string selfPath, string zipPath, ProgressBar bar)
        {
            var fs = new FileStream(selfPath, FileMode.Open, FileAccess.Read, FileShare.Read);
            try
            {
                if (fs.Length < 24) throw new InvalidDataException("安装包损坏");
                fs.Seek(-16, SeekOrigin.End);
                var trailer = new byte[16];
                fs.Read(trailer, 0, 16);
                var magic = Encoding.ASCII.GetString(trailer, 0, 8);
                if (magic != Magic) throw new InvalidDataException("安装包格式不正确");
                var length = BitConverter.ToInt64(trailer, 8);
                if (length <= 0 || length > fs.Length - 16) throw new InvalidDataException("安装包长度异常");

                var payloadStart = fs.Length - 16 - length;
                fs.Seek(payloadStart, SeekOrigin.Begin);

                var buffer = new byte[1024 * 256];
                long done = 0;
                var outFs = File.Create(zipPath);
                try
                {
                    while (done < length)
                    {
                        var want = (int)Math.Min(buffer.Length, length - done);
                        var read = fs.Read(buffer, 0, want);
                        if (read <= 0) break;
                        outFs.Write(buffer, 0, read);
                        done += read;
                        var pct = (int)(done * 90 / length);
                        if (pct > bar.Value && pct <= 90) bar.Value = pct;
                    }
                }
                finally
                {
                    outFs.Dispose();
                }
            }
            finally
            {
                fs.Dispose();
            }
        }

        private static void CreateShortcuts(string exe, string target)
        {
            var shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) return;
            var shell = Activator.CreateInstance(shellType);

            var dirs = new[]
            {
                Environment.GetFolderPath(Environment.SpecialFolder.Programs),
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory)
            };
            foreach (var dir in dirs)
            {
                if (string.IsNullOrEmpty(dir)) continue;
                try
                {
                    var lnkPath = Path.Combine(dir, "Git App-Store.lnk");
                    var lnk = shellType.InvokeMember("CreateShortcut", System.Reflection.BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
                    var t = lnk.GetType();
                    t.InvokeMember("TargetPath", System.Reflection.BindingFlags.SetProperty, null, lnk, new object[] { exe });
                    t.InvokeMember("WorkingDirectory", System.Reflection.BindingFlags.SetProperty, null, lnk, new object[] { target });
                    t.InvokeMember("IconLocation", System.Reflection.BindingFlags.SetProperty, null, lnk, new object[] { exe });
                    t.InvokeMember("Description", System.Reflection.BindingFlags.SetProperty, null, lnk, new object[] { "Git App-Store" });
                    t.InvokeMember("Save", System.Reflection.BindingFlags.InvokeMethod, null, lnk, new object[] { });
                }
                catch { }
            }
        }

        private static void WriteUninstallKey(string target, string exe)
        {
            try
            {
                var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\GitAppStore");
                if (key == null) return;
                key.SetValue("DisplayName", "Git App-Store");
                key.SetValue("DisplayVersion", Version);
                key.SetValue("Publisher", "Git App-Store");
                key.SetValue("DisplayIcon", exe);
                key.SetValue("InstallLocation", target);
                key.SetValue("UninstallString", "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(target, "uninstall.ps1") + "\"");
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                key.Close();
            }
            catch { }
        }

        private static void TryDelete(string file)
        {
            try { if (File.Exists(file)) File.Delete(file); } catch { }
        }

        private static void TryDeleteDir(string dir)
        {
            try { if (Directory.Exists(dir)) Directory.Delete(dir, true); } catch { }
        }
    }
}
