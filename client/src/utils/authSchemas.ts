import { z } from 'zod';

export const SECURITY_QUESTIONS = [
  'What was the name of your first school?',
  'What was your childhood nickname?',
  'In which city were you born?',
  'What was the name of your first pet?',
  'What is your favorite programming language or book?',
  'What was the model of your first laptop or phone?',
] as const;

export const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+61', label: '🇦🇺 +61' },
  { code: '+65', label: '🇸🇬 +65' },
  { code: '+971', label: '🇦🇪 +971' },
  { code: '+49', label: '🇩🇪 +49' },
  { code: '+81', label: '🇯🇵 +81' },
] as const;

export const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  remember_me: z.boolean().optional(),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    first_name: z.string().min(1, 'First name required'),
    last_name: z.string().min(1, 'Last name required'),
    username: z
      .string()
      .regex(/^[a-zA-Z0-9_]{3,30}$/, '3-30 chars (letters, numbers, _)'),
    email: z.string().email('Enter a valid email'),
    country_code: z.string().min(1),
    phone: z
      .string()
      .optional()
      .refine((v) => !v || /^[\d\s()-]{6,15}$/.test(v), 'Invalid phone number'),
    gender: z.enum(['M', 'F', 'Others']),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select date of birth'),
    security_question: z.string().min(1, 'Select a security question'),
    security_answer: z.string().min(2, 'Security answer is required'),
    password: z.string().min(8, 'At least 8 characters'),
    confirm_password: z.string().min(1, 'Confirm your password'),
    terms_accepted: z.boolean().refine((val) => val === true, {
      message: 'Please accept PrepOS Terms & Conditions',
    }),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export type RegisterValues = z.infer<typeof registerSchema>;
