using System;
using System.Diagnostics;
using System.IO;

class CalibraShieldLauncher
{
    static int Main(string[] args)
    {
        try
        {
            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            string scriptPath = Path.Combine(exeDir, "scripts", "launch-server.mjs");

            if (!File.Exists(scriptPath))
            {
                Console.Error.WriteLine("Could not find scripts\\launch-server.mjs next to CalibraShield.exe.");
                Console.WriteLine("Press any key to exit...");
                Console.ReadKey(true);
                return 1;
            }

            string extraArgs = args.Length > 0 ? " " + string.Join(" ", args) : "";
            var psi = new ProcessStartInfo
            {
                FileName = "node",
                Arguments = "\"" + scriptPath + "\"" + extraArgs,
                WorkingDirectory = exeDir,
                UseShellExecute = false
            };

            using (var process = Process.Start(psi))
            {
                if (process == null)
                {
                    Console.Error.WriteLine("Failed to start node process.");
                    return 1;
                }
                process.WaitForExit();
                return process.ExitCode;
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("Error launching CalibraShield: " + ex.Message);
            Console.WriteLine("Ensure Node.js is installed and on your PATH.");
            Console.WriteLine("Press any key to exit...");
            Console.ReadKey(true);
            return 1;
        }
    }
}
