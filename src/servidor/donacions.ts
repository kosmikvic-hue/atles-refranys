import "server-only";
import { enllacPaypalValid, VARIABLE_ENLLAC_PAYPAL } from "@/domini/donacions";

export function enllacPaypal(): string | null {
  return enllacPaypalValid(process.env[VARIABLE_ENLLAC_PAYPAL]);
}
