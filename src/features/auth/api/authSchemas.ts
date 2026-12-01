import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email là bắt buộc.').email('Email không hợp lệ.').max(254, 'Email không được vượt quá 254 ký tự.'),
  password: z.string().min(1, 'Mật khẩu là bắt buộc.').max(200, 'Mật khẩu không được vượt quá 200 ký tự.'),
})
export type LoginFormValues = z.infer<typeof loginSchema>

export const accountDeletionSchema = z.object({
  currentPassword: z
    .string()
    .min(1, 'Mật khẩu hiện tại là bắt buộc.')
    .max(200, 'Mật khẩu hiện tại không được vượt quá 200 ký tự.'),
  confirmRestaurantDeletion: z.boolean(),
  reason: z.string().trim().max(500, 'Lý do xóa không được vượt quá 500 ký tự.'),
})
export type AccountDeletionFormValues = z.infer<typeof accountDeletionSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Mật khẩu hiện tại là bắt buộc.')
      .max(200, 'Mật khẩu hiện tại không được vượt quá 200 ký tự.'),
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới cần ít nhất 8 ký tự.')
      .max(100, 'Mật khẩu mới không được vượt quá 100 ký tự.'),
    confirmNewPassword: z
      .string()
      .min(1, 'Vui lòng nhập lại mật khẩu mới.')
      .max(100, 'Mật khẩu xác nhận không được vượt quá 100 ký tự.'),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword && data.currentPassword && data.newPassword === data.currentPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['newPassword'],
        message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
      })
    }
    if (data.confirmNewPassword !== data.newPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmNewPassword'],
        message: 'Mật khẩu xác nhận không khớp.',
      })
    }
  })
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>

export const registerSchema = z.object({
  restaurantName: z.string().trim().min(1, 'Tên nhà hàng là bắt buộc.').max(150, 'Tên nhà hàng không được vượt quá 150 ký tự.'),
  ownerName: z.string().trim().min(1, 'Họ tên là bắt buộc.').max(150, 'Họ tên không được vượt quá 150 ký tự.'),
  ownerEmail: z.string().trim().min(1, 'Email là bắt buộc.').email('Email không hợp lệ.').max(254, 'Email không được vượt quá 254 ký tự.'),
  ownerPhone: z.string().trim().max(30, 'Số điện thoại không được vượt quá 30 ký tự.'),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự.').max(100, 'Mật khẩu không được vượt quá 100 ký tự.'),
})
export type RegisterFormValues = z.infer<typeof registerSchema>
