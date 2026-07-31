const SMTP_CONFIG_KEY = 'beza_smtp_config_v2';

export interface SMTPConfig {
  senderName: string;
  senderEmail: string;
  host: string;
  port: number;
  user: string;
  pass: string;
  enabled: boolean;
}

export const DEFAULT_SMTP_CONFIG: SMTPConfig = {
  senderName: 'Beza Reminder Bot',
  senderEmail: 'noreply@beza.app',
  host: 'smtp.gmail.com',
  port: 587,
  user: 'allenphilip12345@gmail.com',
  pass: '',
  enabled: true
};

export const getStoredSMTPConfig = (): SMTPConfig => {
  try {
    const raw = localStorage.getItem(SMTP_CONFIG_KEY);
    if (!raw) return DEFAULT_SMTP_CONFIG;
    return { ...DEFAULT_SMTP_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SMTP_CONFIG;
  }
};

export const saveStoredSMTPConfig = (config: SMTPConfig): void => {
  try {
    localStorage.setItem(SMTP_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save SMTP config:', err);
  }
};

export interface SendEmailParams {
  to_email: string;
  task_title: string;
  due_date: string;
  due_time: string;
  priority: string;
  category: string;
}

// Live Render server URLs (supports exact user Render deployment name)
const LIVE_EMAIL_SERVER = 'https://beza-task-reminder-12.onrender.com';
const LOCAL_EMAIL_SERVER = 'http://localhost:3001';

export const sendActualEmail = async (
  params: SendEmailParams,
  smtpConfig: SMTPConfig = getStoredSMTPConfig()
): Promise<{ success: boolean; message: string; previewUrl?: string; isRealDelivery?: boolean }> => {
  const backendUrl = window.location.hostname === 'localhost' ? LOCAL_EMAIL_SERVER : LIVE_EMAIL_SERVER;

  try {
    const response = await fetch(`${backendUrl}/api/send-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        to_email: params.to_email,
        task_title: params.task_title,
        due_date: params.due_date,
        due_time: params.due_time,
        priority: params.priority,
        category: params.category,
        sender_name: smtpConfig.senderName || 'Beza Reminder Bot',
        sender_email: smtpConfig.senderEmail || 'noreply@beza.app',
        smtp_config: smtpConfig.enabled && smtpConfig.pass ? smtpConfig : undefined
      })
    });

    const data = await response.json();

    if (response.ok && data.success) {
      return {
        success: true,
        isRealDelivery: data.isRealDelivery,
        message: data.message || `Email successfully dispatched to ${params.to_email}!`,
        previewUrl: data.previewUrl
      };
    } else {
      return {
        success: false,
        message: data.message || `Failed to dispatch email (Status ${response.status}).`
      };
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: `Email Server unreachable (${errorMsg}).`
    };
  }
};
