// File: src/action-validator.ts
import { z } from 'zod';

const CheckoutNoteSchema = z.object({
  productId: z.string().min(2),
  quantity: z.coerce.number().int().min(1).max(10),
});

export function validateCartFormData(formData: FormData) {
  return CheckoutNoteSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
  });
}
