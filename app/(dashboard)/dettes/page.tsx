import { getOutstandingInvoices } from "@/app/actions/invoices"
import { DebtsManager } from "@/components/debts-manager"
import { getPreferences } from "@/lib/preferences"
import { createTranslator } from "@/lib/i18n"

export default async function DebtsPage() {
  const [debts, { lang }] = await Promise.all([getOutstandingInvoices(), getPreferences()])
  const t = createTranslator(lang)

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          {t("debt.title")}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {t("debt.subtitle")}
        </p>
      </header>
      <DebtsManager invoices={debts} />
    </div>
  )
}
