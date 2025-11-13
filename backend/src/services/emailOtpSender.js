import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const scriptPath = path.resolve(__dirname, '../scripts/send_otp_email.py');

export function sendOtpEmail(recipientEmail, otp) {
  const pythonInterpreter = process.env.PYTHON_PATH || 'python';

  return new Promise((resolve, reject) => {
    const child = spawn(pythonInterpreter, [scriptPath, recipientEmail, otp], {
      env: process.env,
    });

    let stderr = '';

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            stderr.trim() ||
              `send_otp_email.py exited with code ${code ?? 'unknown'}`
          )
        );
      }
    });

    child.on('error', (err) => {
      reject(err);
    });
  });
}

