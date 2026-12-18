const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendOtpEmail(to, code, purpose) {
  let subject = "TasqOn — Verify Your Email";
  let text = `Your TasqOn signup verification code is: ${code}\n\nThis code expires in 10 minutes.`;

  if (purpose === "RESET_PASSWORD") {
    subject = "TasqOn — Password Reset OTP";
    text = `Your TasqOn password reset code is: ${code}\n\nThis code expires in 10 minutes.`;
  } else if (purpose === "LOGIN_2FA") {
    subject = "TasqOn — Two-Factor Login Code";
    text = `Your TasqOn 2FA login verification code is: ${code}\n\nThis code expires in 10 minutes.`;
  }

  await transporter.sendMail({
    from: `"TasqOn" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
  });
}

// Sent instead of a signup code when the email already has an account. The API gives the
// same answer either way, so nobody can use signup to find out who has an account.
async function sendAccountExistsEmail(to) {
  await transporter.sendMail({
    from: `"TasqOn" <${process.env.EMAIL_USER}>`,
    to,
    subject: "TasqOn — You already have an account",
    text:
      "Someone tried to sign up to TasqOn with this email address, but it already has an account.\n\n" +
      "If it was you, log in instead, or use \"Forgot password\" on the login page.\n" +
      "If it was not you, you can ignore this email.",
  });
}

module.exports = { sendOtpEmail, sendAccountExistsEmail };
