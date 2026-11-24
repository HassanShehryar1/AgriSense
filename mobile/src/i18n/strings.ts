export type Language = 'en' | 'ur';

const en = {
  tagline: 'Farm records for crops and dairy, even without internet.',
  continue: 'Continue',
  changeLater: 'You can change this later in Settings.',
  loginHint: 'Use the phone number or email your farm owner invited.',
  phoneOrEmail: 'Phone or email',
  password: 'Password',
  passwordPlaceholder: 'Enter password',
  forgot: 'Forgot password?',
  forgotInfo: "Password reset isn't available yet. Please ask your farm owner.",
  loginButton: 'Log in',
  newHereTitle: 'New here?',
  newHereBody:
    'Ask your farm owner to send you an invite. Your role (Owner, Supervisor or Worker) decides what you can see.',
  enterIdentifier: 'Please enter your phone or email',
  enterPassword: 'Please enter your password',
} as const;

export type StringKey = keyof typeof en;

const ur: Record<StringKey, string> = {
  tagline: 'فصل اور ڈیری کے فارم ریکارڈ، انٹرنیٹ کے بغیر بھی۔',
  continue: 'جاری رکھیں',
  changeLater: 'آپ بعد میں سیٹنگز میں اسے تبدیل کر سکتے ہیں۔',
  loginHint: 'وہ فون نمبر یا ای میل استعمال کریں جس پر آپ کے فارم مالک نے دعوت بھیجی ہے۔',
  phoneOrEmail: 'فون یا ای میل',
  password: 'پاس ورڈ',
  passwordPlaceholder: 'پاس ورڈ درج کریں',
  forgot: 'پاس ورڈ بھول گئے؟',
  forgotInfo: 'پاس ورڈ ری سیٹ ابھی دستیاب نہیں۔ براہ کرم اپنے فارم مالک سے رابطہ کریں۔',
  loginButton: 'لاگ ان کریں',
  newHereTitle: 'نئے ہیں؟',
  newHereBody:
    'اپنے فارم مالک سے دعوت بھیجنے کو کہیں۔ آپ کا کردار (مالک، سپروائزر یا ورکر) طے کرتا ہے کہ آپ کیا دیکھ سکتے ہیں۔',
  enterIdentifier: 'براہ کرم اپنا فون یا ای میل درج کریں',
  enterPassword: 'براہ کرم اپنا پاس ورڈ درج کریں',
};

export const strings = { en, ur };