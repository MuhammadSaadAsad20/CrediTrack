/** English sentence -> plain, everyday Urdu. Words people know from their bank (score, report, PIN) stay as they are said. */
export const UR = {
  // Shared
  'Home': 'ہوم', 'Lender Check': 'لینڈر چیک', 'Profile': 'پروفائل', 'Back': 'واپس', 'Close': 'بند کریں', 'Cancel': 'رہنے دیں',
  'Low': 'کم', 'Moderate': 'درمیانہ', 'High': 'زیادہ', 'Low risk': 'کم خطرہ', 'Moderate risk': 'درمیانہ خطرہ', 'High risk': 'زیادہ خطرہ',
  'Weak': 'کمزور', 'Fair': 'مناسب', 'Good': 'اچھی', 'Strong': 'مضبوط',
  '{n} days late': '{n} دن لیٹ', 'Today': 'آج', 'Tomorrow': 'کل', 'In {n} days': '{n} دن میں', 'Late': 'لیٹ',
  'From your report': 'آپ کی رپورٹ سے', 'Added by you': 'آپ نے شامل کیا', '{a} of {b}': '{b} میں سے {a}',
  'Yes, delete': 'ہاں، ختم کریں', 'Add my credit': 'اپنا کریڈٹ شامل کریں', 'Official score': 'سرکاری اسکور', 'Credit Health': 'کریڈٹ ہیلتھ',

  // Dates
  'Choose a date': 'تاریخ چنیں', 'Previous month': 'پچھلا مہینہ', 'Next month': 'اگلا مہینہ',
  'Mo': 'پیر', 'Tu': 'منگل', 'We': 'بدھ', 'Th': 'جمعرات', 'Fr': 'جمعہ', 'Sa': 'ہفتہ', 'Su': 'اتوار',

  // Sign-in, PIN and session
  'Know your credit.': 'اپنا کریڈٹ جانیں۔', 'Borrow safely.': 'محفوظ قرض لیں۔', 'We send a new code every time you sign in.': 'ہر بار لاگ اِن پر ہم نیا کوڈ بھیجتے ہیں۔',
  'Mobile number': 'موبائل نمبر', 'CNIC number': 'شناختی کارڈ نمبر', 'We keep only a scrambled copy that cannot be read back.': 'ہم اسے صرف خفیہ شکل میں رکھتے ہیں جسے واپس پڑھا نہیں جا سکتا۔',
  'I allow CrediTrack to read the credit report and loans I add, to show me my credit health.': 'میں کریڈ ٹریک کو اجازت دیتا/دیتی ہوں کہ وہ میری شامل کی ہوئی کریڈٹ رپورٹ اور قرضے پڑھ کر مجھے میری کریڈٹ ہیلتھ دکھائے۔',
  'Send code': 'کوڈ بھیجیں', 'Enter the 6-digit code': '6 ہندسوں کا کوڈ لکھیں', 'Sent to {phone}': '{phone} پر بھیجا گیا', 'Demo code: {code}': 'ڈیمو کوڈ: {code}',
  'Demo mode shows the code here instead of sending an SMS.': 'ڈیمو میں کوڈ SMS کے بجائے یہاں دکھایا جاتا ہے۔', 'Code': 'کوڈ', '6 digits': '6 ہندسے', 'Send a new code': 'نیا کوڈ بھیجیں', 'Change number': 'نمبر بدلیں',
  'Create a 4-digit PIN': '4 ہندسوں کا PIN بنائیں', 'Enter it once more': 'ایک بار پھر لکھیں', 'You will use it when the app locks.': 'ایپ لاک ہونے پر یہ کام آئے گا۔',
  'The two PINs were different. Try again.': 'دونوں PIN الگ تھے۔ دوبارہ کوشش کریں۔', '{n} of 4 digits entered': '4 میں سے {n} ہندسے لکھے گئے', 'Delete': 'مٹائیں',
  'Enter your PIN': 'اپنا PIN لکھیں', 'CrediTrack locks after 2 minutes, or when you leave the app.': 'کریڈ ٹریک 2 منٹ بعد یا ایپ سے باہر جانے پر لاک ہو جاتی ہے۔', 'Session ends in {time}': 'سیشن {time} میں ختم ہوگا',
  'Unlock CrediTrack': 'کریڈ ٹریک کھولیں', 'Use fingerprint or face': 'فنگر پرنٹ یا چہرہ استعمال کریں', 'Forgot PIN? Sign in with a code': 'PIN بھول گئے؟ کوڈ سے لاگ اِن کریں',
  'You were away for 5 minutes, so we signed you out. Sign in with a new code.': 'آپ 5 منٹ تک دور رہے، اس لیے ہم نے سیشن ختم کر دیا۔ نئے کوڈ سے لاگ اِن کریں۔',

  // Errors
  'We could not reach CrediTrack. Check your internet and try again.': 'کریڈ ٹریک سے رابطہ نہیں ہو سکا۔ انٹرنیٹ دیکھ کر دوبارہ کوشش کریں۔',
  'Enter a mobile number like 300 1234567.': 'موبائل نمبر اس طرح لکھیں: \u2066300 1234567\u2069', 'A CNIC has 13 digits.': 'شناختی کارڈ نمبر میں 13 ہندسے ہوتے ہیں۔', 'Tick this box to continue.': 'آگے بڑھنے کے لیے یہاں نشان لگائیں۔',
  'Too many tries. Wait a minute, then try again.': 'بہت زیادہ کوششیں ہو گئیں۔ ایک منٹ رک کر دوبارہ کوشش کریں۔', 'We could not send the SMS. Try again in a moment.': 'SMS نہیں بھیجا جا سکا۔ تھوڑی دیر بعد کوشش کریں۔',
  'That code is not right. Tries left: {left}.': 'یہ کوڈ درست نہیں۔ باقی کوششیں: {left}', 'That code no longer works. Ask for a new one.': 'یہ کوڈ اب کام نہیں کرتا۔ نیا کوڈ منگوائیں۔',
  'This number is registered with a different CNIC.': 'یہ نمبر کسی اور شناختی کارڈ کے ساتھ رجسٹر ہے۔', 'This account is blocked. Contact CrediTrack support.': 'یہ اکاؤنٹ بند ہے۔ کریڈ ٹریک سپورٹ سے رابطہ کریں۔',
  'A PIN has 4 digits.': 'PIN میں 4 ہندسے ہوتے ہیں۔', 'Wrong PIN. Tries left: {left}.': 'غلط PIN۔ باقی کوششیں: {left}', 'Three wrong PINs. Sign in with a new code, then choose a new PIN.': 'تین بار غلط PIN لکھا گیا۔ نئے کوڈ سے لاگ اِن کر کے نیا PIN بنائیں۔',
  'Your session ended. Sign in with a new code.': 'آپ کا سیشن ختم ہو گیا۔ نئے کوڈ سے لاگ اِن کریں۔', 'Something in the form is not right. Check it and try again.': 'فارم میں کچھ درست نہیں۔ دیکھ کر دوبارہ کوشش کریں۔',
  'You have reached 200 loans, the most we can keep.': 'آپ کے 200 قرضے ہو گئے ہیں، اس سے زیادہ ہم نہیں رکھ سکتے۔', 'We could not find that. It may already be gone.': 'یہ نہیں ملا۔ شاید پہلے ہی ختم ہو چکا ہے۔',
  'This file is too large. The limit is 5 MB and 40 pages.': 'یہ فائل بہت بڑی ہے۔ حد 5 MB اور 40 صفحے ہے۔', 'We could not read this file. Choose a PDF.': 'ہم یہ فائل نہیں پڑھ سکے۔ PDF چنیں۔',
  'This PDF has a password. Remove the password and try again.': 'اس PDF پر پاس ورڈ ہے۔ پاس ورڈ ہٹا کر دوبارہ کوشش کریں۔', 'This PDF has no readable text. It may be a scan or a photo.': 'اس PDF میں پڑھنے کے قابل تحریر نہیں۔ شاید یہ اسکین یا تصویر ہے۔',
  'We cannot read this report layout yet. You can add your loans yourself.': 'ہم ابھی اس قسم کی رپورٹ نہیں پڑھ سکتے۔ آپ اپنے قرضے خود شامل کر سکتے ہیں۔', 'The report has no loans in it.': 'اس رپورٹ میں کوئی قرض نہیں ہے۔',
  'Some details in this report could not be read. You can add your loans yourself.': 'اس رپورٹ کی کچھ تفصیل نہیں پڑھی جا سکی۔ آپ اپنے قرضے خود شامل کر سکتے ہیں۔', 'Something went wrong on our side. Please try again.': 'ہماری طرف سے کوئی خرابی ہوئی۔ دوبارہ کوشش کریں۔',

  // Adding a report
  'Check your report': 'اپنی رپورٹ دیکھ لیں', 'We found {n} loans': 'ہمیں {n} قرضے ملے', '{name} · report of {date}': '{name} · رپورٹ {date}', 'Taken {date}': '{date} کو لیا',
  'Looks right, continue': 'ٹھیک ہے، آگے بڑھیں', 'Use a different report': 'دوسری رپورٹ لگائیں', 'Update your report': 'رپورٹ تازہ کریں', 'Add your credit': 'اپنا کریڈٹ شامل کریں',
  'Your credit report belongs to you. Get it from the bureau, then add it here.': 'آپ کی کریڈٹ رپورٹ آپ کی اپنی ہے۔ بیورو سے لے کر یہاں شامل کریں۔', 'Upload my credit report': 'میری کریڈٹ رپورٹ اپ لوڈ کریں',
  'We read your loans and official score from the PDF. We do not keep the file.': 'ہم PDF سے آپ کے قرضے اور سرکاری اسکور پڑھتے ہیں۔ فائل اپنے پاس نہیں رکھتے۔', 'Choose PDF': 'PDF چنیں', 'Try Ali’s sample report': 'علی کی نمونہ رپورٹ دیکھیں',
  'Enter my loans myself': 'قرضے خود لکھوں گا/گی', 'If you do not have your report yet.': 'اگر آپ کے پاس ابھی رپورٹ نہیں ہے۔',

  // Home
  'Assalam-o-Alaikum': 'السلام علیکم', 'Welcome': 'خوش آمدید', 'To pay this week': 'اس ہفتے ادا کرنا ہے', 'Nothing to pay this week': 'اس ہفتے کوئی ادائیگی نہیں', '{amount} of this is late': 'اس میں سے {amount} لیٹ ہے', 'Credit Health {score} out of 100, {band}. See why.': 'کریڈٹ ہیلتھ 100 میں سے {score}، {band}۔ وجہ دیکھیں۔',
  'See why': 'وجہ دیکھیں', 'Official score {score} of {max}': 'سرکاری اسکور {max} میں سے {score}', 'From your report, {date}': 'آپ کی رپورٹ سے، {date}', 'Added by you, {date}': 'آپ نے شامل کیا، {date}',
  'Nothing to show yet': 'ابھی دکھانے کو کچھ نہیں', 'Add your credit report or a loan to see your Credit Health.': 'کریڈٹ ہیلتھ دیکھنے کے لیے اپنی رپورٹ یا کوئی قرض شامل کریں۔', 'Upload a new report': 'نئی رپورٹ اپ لوڈ کریں',
  'Your report is over a month old. Add a new one.': 'آپ کی رپورٹ ایک مہینے سے پرانی ہے۔ نئی شامل کریں۔', 'Add Loan': 'قرض شامل کریں', 'Loan Calculator': 'قرض کیلکولیٹر', 'Analyse': 'جائزہ', 'What a new loan would really cost': 'نئے قرض کا اصل خرچ', 'Your risk of missing a payment, and why': 'قسط رہ جانے کا خطرہ اور اس کی وجہ', 'Open {lender}': '{lender} کھولیں', 'Paid off': 'ادا ہو چکا',

  // Lender check
  'Lender (app or company)': 'قرض دینے والی ایپ یا کمپنی', 'Type the app’s name': 'ایپ کا نام لکھیں', 'Licensed': 'لائسنس یافتہ', 'Not on list': 'فہرست میں نہیں', 'We could not check this lender. Check your internet.': 'ہم اس ایپ کو چیک نہیں کر سکے۔ انٹرنیٹ دیکھیں۔',
  'Not on SECP’s list of {date}.': 'یہ SECP کی {date} کی فہرست میں نہیں ہے۔', 'Did you mean {app}? Fake apps copy real names.': 'کیا آپ کا مطلب {app} ہے؟ جعلی ایپس اصلی نام نقل کرتی ہیں۔',
  'You can still track this loan, but avoid borrowing from it again.': 'آپ اس قرض کا حساب رکھ سکتے ہیں، مگر یہاں سے دوبارہ قرض نہ لیں۔', 'Your contacts': 'آپ کے رابطہ نمبر', 'Your photos': 'آپ کی تصویریں', 'Your SMS': 'آپ کے SMS',
  'Nano loans': 'چھوٹے قرضے', 'Buy now, pay later': 'ابھی خریدیں، بعد میں ادا کریں', '(demo lender)': '(ڈیمو ایپ)', 'This app asks for': 'یہ ایپ مانگتی ہے', 'On SECP’s approved list': 'SECP کی منظور شدہ فہرست میں ہے',
  'Licensed does not mean cheap. Check the true cost in the Loan Calculator.': 'لائسنس کا مطلب سستا ہونا نہیں۔ اصل خرچ قرض کیلکولیٹر میں دیکھیں۔', 'Removed from SECP’s list': 'SECP کی فہرست سے نکال دی گئی', 'Not on SECP’s approved list': 'SECP کی منظور شدہ فہرست میں نہیں',
  'Check the spelling. If it asks for your contacts, photos or SMS, do not install it.': 'نام کے ہجے دیکھ لیں۔ اگر ایپ آپ کے رابطے، تصویریں یا SMS مانگے تو انسٹال نہ کریں۔', 'Check a loan app before you borrow.': 'قرض لینے سے پہلے ایپ چیک کریں۔', 'App or company name': 'ایپ یا کمپنی کا نام',
  '{n} lending apps on the list': 'فہرست میں {n} قرض ایپس ہیں', 'SECP, updated {date}': 'SECP، تازہ {date}', 'See SECP’s list': 'SECP کی فہرست دیکھیں',

  // Adding a loan
  'Add a loan': 'قرض شامل کریں', 'Enter the lender’s name.': 'قرض دینے والے کا نام لکھیں۔', 'Enter the amount you received.': 'جو رقم ملی وہ لکھیں۔', 'Choose a date.': 'تاریخ چنیں۔', 'This date is in the future.': 'یہ تاریخ ابھی آئی نہیں۔', 'Enter 2 to 60 months.': '2 سے 60 مہینے لکھیں۔',
  'Enter the amount to pay back.': 'واپس کرنے والی رقم لکھیں۔', 'This is less than the {amount} you received.': 'یہ آپ کو ملنے والے {amount} سے کم ہے۔', 'This must be after the day you took the loan.': 'یہ تاریخ قرض لینے کے دن کے بعد ہونی چاہیے۔',
  'Amount you received': 'رقم جو آپ کو ملی', 'Day you took it': 'قرض لینے کا دن', 'Pay all at once': 'ایک ساتھ ادائیگی', 'Pay monthly': 'ماہانہ قسط', 'Amount to pay back': 'واپس کرنے والی رقم', 'Amount each month': 'ہر مہینے کی قسط', 'Number of months': 'کتنے مہینے',
  'Due date': 'ادائیگی کی تاریخ', 'First due date': 'پہلی قسط کی تاریخ', 'You pay {amount} extra. That is about {rate} a year.': 'آپ {amount} زیادہ دیں گے۔ یہ سالانہ تقریباً {rate} بنتا ہے۔', 'You pay {amount} extra in total.': 'آپ کل {amount} زیادہ دیں گے۔',
  'We remind you 3, 2 and 1 days before, on the day, and if it is late.': 'ہم 3، 2 اور 1 دن پہلے، اسی دن، اور لیٹ ہونے پر یاد دلاتے ہیں۔', 'Save loan': 'قرض محفوظ کریں',

  // Calculator
  'Amount offered': 'رقم جو مل رہی ہے', 'Days to repay': 'واپسی کے دن', 'Interest and fees': 'سود اور فیس', 'Fill in the offer to see its true cost.': 'اصل خرچ دیکھنے کے لیے تفصیل لکھیں۔', 'You will pay back': 'آپ واپس کریں گے', 'Yearly rate': 'سالانہ شرح', 'about {rate}': 'تقریباً {rate}',
  'SECP limits': 'SECP کی حدیں', 'Highest yearly rate for you: {cap}. Rules as reported in November 2026.': 'آپ کے لیے زیادہ سے زیادہ سالانہ شرح: {cap}۔ اصول نومبر 2026 کی خبروں کے مطابق ہیں۔', 'SECP has small-loan limits, but this lender offers another kind of loan. Compare the yearly rate yourself.': 'SECP کی حدیں چھوٹے قرضوں کے لیے ہیں، مگر یہ ادارہ دوسری قسم کا قرض دیتا ہے۔ سالانہ شرح کا خود موازنہ کریں۔', 'With {lender}': '{lender} کے ساتھ', 'With this app': 'اس ایپ کے ساتھ', 'All loan apps together': 'تمام قرض ایپس ملا کر', 'OK': 'ٹھیک', 'Over': 'حد سے زیادہ', 'New-loan Check': 'نئے قرض کی جانچ',
  'We found no warning signs in the loans you have added.': 'آپ کے شامل کیے ہوئے قرضوں میں خطرے کی کوئی نشانی نہیں ملی۔', 'Pay {lender} first.': 'پہلے {lender} ادا کریں۔', 'The limits leave you {amount} at most here.': 'حد کے مطابق یہاں سے زیادہ سے زیادہ {amount} لے سکتے ہیں۔', 'You are already at the limit here.': 'آپ یہاں پہلے ہی حد پر ہیں۔',
  'You already have a late payment ({lender})': 'آپ کی ایک قسط پہلے ہی لیٹ ہے ({lender})', 'It goes over SECP’s {limit} limit for one app': 'یہ ایک ایپ کے لیے SECP کی {limit} کی حد سے زیادہ ہے', 'It goes over SECP’s {limit} limit for all apps': 'یہ تمام ایپس کے لیے SECP کی {limit} کی حد سے زیادہ ہے',
  'It costs more than SECP’s {cap} a year. The most it can charge here is {fees}': 'یہ SECP کی سالانہ {cap} کی حد سے مہنگا ہے۔ یہاں زیادہ سے زیادہ {fees} لیے جا سکتے ہیں', 'SECP lets small app loans run for {days} days at most': 'SECP کے مطابق ایپ کا چھوٹا قرض زیادہ سے زیادہ {days} دن کا ہو سکتا ہے', 'You still owe {lender}. Finish that loan first': 'آپ ابھی {lender} کے مقروض ہیں۔ پہلے وہ قرض ختم کریں',
  '{lender} is not on SECP’s list': '{lender} SECP کی فہرست میں نہیں ہے', 'Your missed-payment risk is already raised': 'قسط رہ جانے کا خطرہ پہلے ہی بڑھا ہوا ہے', 'You already owe two or more lenders': 'آپ پہلے ہی دو یا زیادہ جگہوں کے مقروض ہیں',

  // Analyse
  'No loans to analyse': 'جائزے کے لیے کوئی قرض نہیں', 'Add a report or a loan first.': 'پہلے رپورٹ یا قرض شامل کریں۔', 'Missed-payment risk, next 30 days': 'اگلے 30 دن میں قسط رہ جانے کا خطرہ', 'An AI estimate, trained on simulated borrowers. A guide, not a promise.': 'یہ AI کا اندازہ ہے جو فرضی قرض داروں کے ڈیٹا پر سکھایا گیا۔ یہ رہنمائی ہے، یقینی بات نہیں۔',
  'How we got there': 'یہ اندازہ کیسے بنا', 'A typical borrower': 'عام قرض دار', 'Your risk': 'آپ کا خطرہ', 'Every loan is paid, so there is nothing to miss.': 'تمام قرضے ادا ہو چکے ہیں، اب کوئی قسط باقی نہیں۔',
  'This looks like a debt cycle': 'یہ قرض کا چکر لگتا ہے', 'You borrowed from {newer} on {taken}. Your {older} payment was due on {due}.': 'آپ نے {taken} کو {newer} سے قرض لیا، جبکہ {older} کی قسط {due} کو تھی۔', 'Pay off {lender} before you take any new loan.': 'کوئی نیا قرض لینے سے پہلے {lender} ادا کریں۔',
  'Credit Health over 6 months': '6 مہینوں کی کریڈٹ ہیلتھ', 'no loans yet': 'ابھی کوئی قرض نہیں تھا', 'Your credit history': 'آپ کی کریڈٹ ہسٹری', 'Show less': 'کم دکھائیں', 'Show all {n}': 'سب {n} دکھائیں',
  'Took {amount} from {lender}': '{lender} سے {amount} لیے', 'Paid {lender} {amount} on time': '{lender} کو {amount} وقت پر ادا کیے', 'Paid {lender} {amount}, {days} days late': '{lender} کو {amount} ادا کیے، {days} دن لیٹ', 'Missed {lender} {amount}': '{lender} کی {amount} کی قسط رہ گئی',
  '{lender} payment is {days} days late': '{lender} کی قسط {days} دن لیٹ ہے', 'Nothing is late right now': 'اس وقت کوئی قسط لیٹ نہیں', 'You owe {n} lenders': 'آپ {n} جگہوں کے مقروض ہیں', 'You owe loan apps {amount}': 'قرض ایپس کے {amount} باقی ہیں', '{amount} is due in the next 30 days': 'اگلے 30 دن میں {amount} دینے ہیں',
  'No finished payments to judge from yet': 'ابھی کوئی مکمل ادائیگی نہیں جس سے اندازہ ہو', '{n} of {of} payments made on time': '{of} میں سے {n} قسطیں وقت پر ادا ہوئیں', '{n} payments on record, too few to judge': 'ریکارڈ میں صرف {n} قسطیں ہیں، اندازے کے لیے کم', '{n} payments made so far': 'اب تک {n} قسطیں ادا ہوئیں', 'Took a loan to repay a loan': 'قرض چکانے کے لیے قرض لیا', 'No borrowing to repay another loan': 'قرض چکانے کے لیے نیا قرض نہیں لیا',
  'New loans in the last 60 days: {n}': 'پچھلے 60 دن میں نئے قرضے: {n}', 'Months of credit history: {n}': 'کریڈٹ ہسٹری کے مہینے: {n}',

  // Credit Health
  'Hurting a lot': 'بہت نقصان', 'Hurting': 'نقصان', 'Helping': 'فائدہ', 'What is shaping it': 'اس پر کیا اثر ڈال رہا ہے', 'Best next step': 'اگلا بہترین قدم', 'Open the best next step': 'اگلا بہترین قدم کھولیں', 'Add a loan to see your Credit Health.': 'کریڈٹ ہیلتھ دیکھنے کے لیے قرض شامل کریں۔',
  'Pay {lender} {amount}. Your Credit Health can rise once nothing is late.': '{lender} کو {amount} ادا کریں۔ جب کوئی قسط لیٹ نہ رہے تو آپ کی کریڈٹ ہیلتھ بڑھ سکتی ہے۔', 'It cannot go above Fair while a payment is late.': 'جب تک کوئی قسط لیٹ ہو، یہ مناسب سے اوپر نہیں جا سکتی۔',
  'Pay {lender} {amount}. Your Credit Health would go from {from} to {to} ({band}).': '{lender} کو {amount} ادا کریں۔ آپ کی کریڈٹ ہیلتھ {from} سے {to} ہو جائے گی ({band})۔',
  'Late right now': 'اس وقت لیٹ', '{lender} · {days} days late': '{lender} · {days} دن لیٹ', 'Borrowing to repay': 'قرض چکانے کے لیے قرض', '{newer}, just before {older} was due': '{newer}، {older} کی قسط سے ذرا پہلے', 'Lenders at once': 'ایک وقت میں کئی قرض', '{n} lenders': '{n} جگہوں سے', 'App loans owed': 'قرض ایپس کا بقایا', '{owed} of the {limit} limit': '{limit} کی حد میں سے {owed}',
  'Short credit history': 'مختصر کریڈٹ ہسٹری', 'Less than a year': 'ایک سال سے کم', 'Payments on time': 'وقت پر ادائیگی', '{n} of {of} paid on time': '{of} میں سے {n} وقت پر ادا',
  'Credit Health is our own guide. Banks use the official score.': 'کریڈٹ ہیلتھ ہماری اپنی رہنمائی ہے۔ بینک سرکاری اسکور دیکھتے ہیں۔', 'No official score yet. Upload your report, or add the score yourself.': 'ابھی سرکاری اسکور نہیں۔ رپورٹ اپ لوڈ کریں یا اسکور خود لکھیں۔',
  'Up {n}': '{n} بڑھا', 'Down {n}': '{n} کم ہوا', 'No change': 'کوئی فرق نہیں', 'Add a score myself': 'اسکور خود لکھیں', 'Score': 'اسکور', 'Out of': 'کُل میں سے', 'Copy both numbers from your report. The score cannot be above the highest.': 'دونوں نمبر رپورٹ سے دیکھ کر لکھیں۔ اسکور کُل سے زیادہ نہیں ہو سکتا۔', 'Date on the report': 'رپورٹ کی تاریخ', 'Save score': 'اسکور محفوظ کریں',

  // One loan
  'Loan': 'قرض', 'We could not find this loan.': 'یہ قرض نہیں ملا۔', 'Left to pay': 'ادا کرنا باقی', 'of {total} in total': 'کُل {total} میں سے', 'Licensed lender': 'لائسنس یافتہ', 'Not on SECP’s list': 'SECP کی فہرست میں نہیں', 'Next payment': 'اگلی قسط', 'Due {date}': 'تاریخ: {date}', 'Mark as paid': 'ادا ہو گئی، نشان لگائیں',
  'This only updates CrediTrack. It does not send money.': 'اس سے صرف کریڈ ٹریک میں حساب بدلتا ہے، پیسے نہیں جاتے۔', 'All paid. Well done.': 'سب ادا ہو گیا۔ شاباش!', 'Reminders for {date}': '{date} کی یاد دہانیاں', '{n} days before': '{n} دن پہلے', 'On the day': 'اسی دن', 'Every day while it is late': 'لیٹ ہونے پر روزانہ', 'Sent {date}': '{date} کو بھیجی', '{n} sent': '{n} بھیجی گئیں',
  'We send these to your phone until you mark it as paid.': 'جب تک آپ ادائیگی کا نشان نہ لگائیں، ہم یہ آپ کے فون پر بھیجتے رہیں گے۔', 'In a browser, reminders drop in at the top of the app while it is open. The phone app sends notifications.': 'براؤزر میں یاد دہانی کھلی ہوئی ایپ کے اوپر آتی ہے۔ فون ایپ نوٹیفکیشن بھیجتی ہے۔', 'Your phone reminds you at 9 am until you mark it as paid.': 'ادائیگی کا نشان لگانے تک آپ کا فون صبح 9 بجے یاد دلائے گا۔',
  'All payments': 'تمام قسطیں', 'Paid {date}': '{date} کو ادا', 'Not paid yet': 'ابھی ادا نہیں ہوئی', 'Delete this loan and its payments?': 'یہ قرض اور اس کی قسطیں ختم کر دیں؟', 'Keep it': 'رہنے دیں', 'Delete this loan': 'یہ قرض ختم کریں',

  // Notifications made on the phone
  'Payment reminders': 'قسط کی یاد دہانی', '{lender} is due in {n} days': '{lender} کی قسط {n} دن میں ہے', '{lender} is due today': '{lender} کی قسط آج ہے', '{lender} is {n} days late': '{lender} کی قسط {n} دن لیٹ ہے', 'Pay {amount}, then mark it as paid.': '{amount} ادا کریں، پھر ایپ میں نشان لگائیں۔',

  // Profile
  'Your account': 'آپ کا اکاؤنٹ', 'Last one: {date}': 'پچھلی: {date}', 'None added yet': 'ابھی کوئی نہیں', 'Language': 'زبان', 'How we protect you': 'آپ کی حفاظت',
  'The app locks after 2 minutes or when you leave, and signs out after 5. We keep your PIN and CNIC only in scrambled form.': 'ایپ 2 منٹ بعد یا باہر جانے پر لاک، اور 5 منٹ بعد لاگ آؤٹ ہو جاتی ہے۔ آپ کا PIN اور شناختی کارڈ نمبر صرف خفیہ شکل میں رکھا جاتا ہے۔',
  'Change PIN': 'PIN بدلیں', 'Your PIN is changed.': 'آپ کا PIN بدل گیا ہے۔', 'Enter your current PIN': 'موجودہ PIN لکھیں', 'Choose a new PIN': 'نیا PIN چنیں', 'Sign out': 'لاگ آؤٹ', 'Delete my account': 'میرا اکاؤنٹ ختم کریں',
  'Delete your account, loans, scores and history? This cannot be undone.': 'اکاؤنٹ، قرضے، اسکور اور ہسٹری سب ختم کر دیں؟ یہ واپس نہیں آئیں گے۔', 'Keep them': 'رہنے دیں', 'Your account and all its data were deleted.': 'آپ کا اکاؤنٹ اور سارا ڈیٹا ختم کر دیا گیا۔',
} as const;
