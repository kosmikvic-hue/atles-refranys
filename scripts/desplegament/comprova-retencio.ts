import { comprovaRetencioBd } from "./retencio";

const OPCIO_SENSE_CRON = "--sense-cron";
const senseCron = process.argv.includes(OPCIO_SENSE_CRON);

const errors = await comprovaRetencioBd(process.env, { senseCron });
if (errors.length > 0) {
  console.error(`La retenció no és correcta (${String(errors.length)} problemes):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(
  `Retenció correcta${senseCron ? ` (${OPCIO_SENSE_CRON}: pg_cron NO comprovat, només local)` : ": pg_cron amb les dues tasques, logs del rol i estat_retencio() a zeros"}`,
);
