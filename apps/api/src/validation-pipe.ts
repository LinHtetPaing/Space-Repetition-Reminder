import { ValidationPipe, type ValidationPipeOptions } from "@nestjs/common";

/** Shared by the API process and the request-body tests. */
export const validationPipeOptions: ValidationPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
};

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe(validationPipeOptions);
}
