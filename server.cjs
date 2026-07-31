const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

let testAccount = null;
let defaultTransporter = null;

// Initialize Nodemailer Transporter
async function getTransporter(smtpConfig) {
  if (smtpConfig && smtpConfig.enabled && smtpConfig.user && smtpConfig.pass) {
    const cleanUser = (smtpConfig.user || '').trim();
    const cleanPass = (smtpConfig.pass || '').replace(/\s+/g, '').trim();
    const host = (smtpConfig.host || '').trim();

    const isGmail = host.includes('gmail') || cleanUser.endsWith('@gmail.com');

    let transportOptions;
    if (isGmail) {
      transportOptions = {
        service: 'gmail',
        auth: {
          user: cleanUser,
          pass: cleanPass
        },
        tls: {
          rejectUnauthorized: false
        }
      };
    } else {
      transportOptions = {
        host: host || 'smtp.gmail.com',
        port: Number(smtpConfig.port) || 587,
        secure: Number(smtpConfig.port) === 465,
        auth: {
          user: cleanUser,
          pass: cleanPass
        },
        tls: {
          rejectUnauthorized: false
        }
      };
    }

    return {
      transporter: nodemailer.createTransport(transportOptions),
      isRealDelivery: true
    };
  }

  if (!defaultTransporter) {
    if (!testAccount) {
      testAccount = await nodemailer.createTestAccount();
      console.log('Created Ethereal Test Account:', testAccount.user);
    }

    defaultTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
  }

  return {
    transporter: defaultTransporter,
    isRealDelivery: false
  };
}

// Root endpoint for Render web health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Beza Email Gateway Server Live', port: PORT });
});

// Endpoint: Send Email
app.post('/api/send-email', async (req, res) => {
  try {
    const { to_email, task_title, due_date, due_time, priority, category, sender_name, sender_email, smtp_config } = req.body;

    if (!to_email) {
      return res.status(400).json({ success: false, message: 'Recipient email is required.' });
    }

    const { transporter: mailTransporter, isRealDelivery } = await getTransporter(smtp_config);

    const displaySenderName = sender_name || 'Beza Reminder Bot';
    const displaySenderEmail = sender_email || 'noreply@beza.app';
    const fromHeader = `"${displaySenderName}" <${displaySenderEmail}>`;

    const mailOptions = {
      from: fromHeader,
      to: to_email,
      subject: `⏰ Task Reminder: ${task_title}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #0B0F19; color: #F9FAFB; border-radius: 12px; max-width: 600px; margin: 0 auto;">
          <div style="border-bottom: 1px solid #374151; padding-bottom: 12px; margin-bottom: 16px; font-size: 13px; color: #9CA3AF;">
            From: <strong>${displaySenderName} &lt;${displaySenderEmail}&gt;</strong>
          </div>
          <h2 style="color: #6366F1; margin-top: 0; font-size: 22px;">⏰ ${displaySenderName}</h2>
          <p style="font-size: 16px;">Hello!</p>
          <p style="font-size: 15px; color: #9CA3AF;">This is an automated reminder for your scheduled task:</p>
          <div style="background-color: #1F2937; border-left: 4px solid #6366F1; padding: 18px; margin: 18px 0; border-radius: 0 8px 8px 0;">
            <h3 style="margin: 0 0 10px 0; color: #F9FAFB; font-size: 18px;">${task_title}</h3>
            <p style="margin: 6px 0; color: #D1D5DB;">📅 <strong>Due Date:</strong> ${due_date} at ${due_time}</p>
            <p style="margin: 6px 0; color: #D1D5DB;">⚡ <strong>Priority:</strong> <span style="color: ${priority === 'Urgent' ? '#EF4444' : priority === 'High' ? '#F59E0B' : '#3B82F6'}; font-weight: bold;">${priority}</span></p>
            <p style="margin: 6px 0; color: #D1D5DB;">🏷️ <strong>Category:</strong> ${category || 'Work'}</p>
          </div>
          <p style="font-size: 13px; color: #6B7280; margin-bottom: 0;">Sent by ${displaySenderName} via Beza Task Reminder</p>
        </div>
      `
    };

    const info = await mailTransporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info);

    if (isRealDelivery) {
      console.log(`Real email dispatched directly to ${to_email} from "${fromHeader}"!`);
      return res.json({
        success: true,
        isRealDelivery: true,
        message: `Real email successfully delivered to ${to_email} inbox from "${displaySenderName} <${displaySenderEmail}>"!`,
        messageId: info.messageId
      });
    } else {
      console.log(`Sandboxed Ethereal preview generated for ${to_email} from "${fromHeader}"`);
      return res.json({
        success: true,
        isRealDelivery: false,
        message: `Sandboxed Preview generated. (From: "${displaySenderName} <${displaySenderEmail}>"). To deliver directly to your real Gmail inbox, enter your 16-character Gmail App Password in Settings!`,
        messageId: info.messageId,
        previewUrl: previewUrl || undefined
      });
    }
  } catch (err) {
    console.error('Failed to send email:', err);
    let friendlyMessage = err.message;

    if (err.message.includes('535') || err.message.includes('BadCredentials') || err.message.includes('Invalid login')) {
      friendlyMessage = 'Google Authentication Failed (535 Bad Credentials). Google rejected your password. You MUST use a 16-character App Password generated at myaccount.google.com/apppasswords (NOT your main Gmail account password). Make sure 2-Step Verification is turned on in your Google Account!';
    }

    return res.status(500).json({
      success: false,
      message: friendlyMessage
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Beza Local Email Gateway Server' });
});

app.listen(PORT, () => {
  console.log(`🚀 Beza Email Gateway running on port ${PORT}`);
});
