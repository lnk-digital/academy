import { z } from 'zod';

export const launchPlayerSchema = z.object({
  lectureId: z.string().trim().min(1, 'معرف المحاضرة مطلوب'),
});

export const exchangePlayerTokenSchema = z
  .object({
    token: z.string().trim().min(10, 'رمز التشغيل غير صالح'),
    device_id: z.string().trim().min(3, 'معرف الجهاز مطلوب').optional(),
    deviceId: z.string().trim().min(3, 'معرف الجهاز مطلوب').optional(),
    deviceInfo: z
      .object({
        platform: z.string().optional(),
        osVersion: z.string().optional(),
        appVersion: z.string().optional(),
        deviceName: z.string().optional(),
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.device_id && !data.deviceId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['device_id'],
        message: 'معرف الجهاز مطلوب',
      });
    }
  })
  .transform((data) => ({
    token: data.token,
    deviceId: (data.device_id ?? data.deviceId) as string,
    deviceInfo: data.deviceInfo,
  }));
