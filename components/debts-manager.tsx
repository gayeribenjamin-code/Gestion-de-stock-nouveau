"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CalendarDays, CircleDollarSign, HandCoins, Search } from "lucide-react"
import { recordInvoicePayment, type OutstandingInvoiceRow } from "@/app/actions/invoices"
import { usePreferences } from "@/components/preferences-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

type DebtGroup = {
  key: string
  customerName: string | null
  invoices: OutstandingInvoiceRow[]
  totalDue: number
}

export function DebtsManager({ invoices }: { invoices: OutstandingInvoiceRow[] }) {
  const { t, money, fromBase, toBase, formatDate } = usePreferences()
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [selectedInvoice, setSelectedInvoice] = useState<OutstandingInvoiceRow | null>(null)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [saving, setSaving] = useState(false)

  const filteredInvoices = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return invoices
    return invoices.filter(
      (invoice) =>
        invoice.invoiceNumber.toLocaleLowerCase().includes(normalizedQuery) ||
        (invoice.customerName ?? "").toLocaleLowerCase().includes(normalizedQuery),
    )
  }, [invoices, query])

  const groups = useMemo(() => {
    const grouped = new Map<string, DebtGroup>()
    for (const invoice of filteredInvoices) {
      const nameKey = invoice.customerName?.trim().toLocaleLowerCase() || "unknown"
      const key = invoice.customerId === null ? `name:${nameKey}` : `id:${invoice.customerId}`
      const existing = grouped.get(key)
      if (existing) {
        existing.invoices.push(invoice)
        existing.totalDue += invoice.remainingAmount
      } else {
        grouped.set(key, {
          key,
          customerName: invoice.customerName,
          invoices: [invoice],
          totalDue: invoice.remainingAmount,
        })
      }
    }
    return [...grouped.values()].sort((a, b) => b.totalDue - a.totalDue)
  }, [filteredInvoices])

  const totalDue = filteredInvoices.reduce((sum, invoice) => sum + invoice.remainingAmount, 0)
  const paymentLimit = selectedInvoice ? fromBase(selectedInvoice.remainingAmount) : 0
  const enteredPayment = Number(paymentAmount)
  const paymentIsValid =
    Number.isFinite(enteredPayment) && enteredPayment > 0 && enteredPayment <= paymentLimit

  function openPayment(invoice: OutstandingInvoiceRow) {
    setSelectedInvoice(invoice)
    setPaymentAmount(String(fromBase(invoice.remainingAmount)))
  }

  async function savePayment() {
    if (!selectedInvoice || !paymentIsValid) {
      toast.error(t("debt.amountInvalid"))
      return
    }

    setSaving(true)
    try {
      const amountInBase =
        enteredPayment === paymentLimit
          ? selectedInvoice.remainingAmount
          : toBase(enteredPayment)
      await recordInvoicePayment(selectedInvoice.id, amountInBase)
      toast.success(t("debt.paymentSaved"))
      setSelectedInvoice(null)
      setPaymentAmount("")
      router.refresh()
    } catch {
      toast.error(t("debt.paymentError"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardContent className="flex items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{t("debt.totalOutstanding")}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-destructive sm:text-3xl">
              {money(totalDue)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {filteredInvoices.length} {t("debt.invoiceCount").toLocaleLowerCase()} · {groups.length} {t("debt.customerCount").toLocaleLowerCase()}
            </p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <CircleDollarSign className="size-5" aria-hidden="true" />
          </div>
        </CardContent>
      </Card>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("debt.search")}
          aria-label={t("debt.search")}
          className="h-11 pl-9 text-base"
        />
      </div>

      {groups.length === 0 ? (
        <Empty className="rounded-xl border border-border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HandCoins aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t("debt.none")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <Card key={group.key}>
              <CardHeader className="gap-3 border-b pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-base font-semibold">
                      {group.customerName?.trim() || t("debt.noCustomer")}
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {group.invoices.length} {t("debt.invoiceCount").toLocaleLowerCase()}
                    </p>
                  </div>
                  <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-destructive">
                    {money(group.totalDue)}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 p-3">
                {group.invoices.map((invoice) => (
                  <article key={invoice.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/factures/${invoice.id}`}
                          className="inline-flex min-h-8 items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                        >
                          {invoice.invoiceNumber}
                        </Link>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          {formatDate(invoice.createdAt)}
                        </p>
                      </div>
                      <Badge variant="destructive" className="shrink-0 tabular-nums">
                        {money(invoice.remainingAmount)}
                      </Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
                      <div>
                        <p className="text-muted-foreground">{t("debt.total")}</p>
                        <p className="mt-1 font-medium tabular-nums">{money(invoice.total)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{t("debt.paidSoFar")}</p>
                        <p className="mt-1 font-medium tabular-nums">{money(invoice.paidAmount)}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      className="mt-3 min-h-11 w-full gap-2"
                      onClick={() => openPayment(invoice)}
                    >
                      <HandCoins data-icon="inline-start" aria-hidden="true" />
                      {t("debt.recordPayment")}
                    </Button>
                  </article>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={selectedInvoice !== null}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setSelectedInvoice(null)
            setPaymentAmount("")
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("debt.paymentTitle")}</DialogTitle>
            <DialogDescription>
              {selectedInvoice
                ? `${selectedInvoice.invoiceNumber} · ${t("debt.paymentDescription")}`
                : t("debt.paymentDescription")}
            </DialogDescription>
          </DialogHeader>
          {selectedInvoice && (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg bg-muted p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{t("debt.remaining")}</span>
                  <span className="font-semibold tabular-nums">{money(selectedInvoice.remainingAmount)}</span>
                </div>
              </div>
              <FieldGroup>
                <Field data-invalid={paymentAmount !== "" && !paymentIsValid}>
                  <FieldLabel htmlFor="debt-payment-amount">{t("debt.paymentAmount")}</FieldLabel>
                  <Input
                    id="debt-payment-amount"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={paymentLimit}
                    step={1}
                    value={paymentAmount}
                    onChange={(event) => setPaymentAmount(event.target.value)}
                    aria-invalid={paymentAmount !== "" && !paymentIsValid}
                    className="h-12 text-base"
                  />
                  {paymentAmount !== "" && !paymentIsValid && (
                    <FieldError>{t("debt.amountInvalid")}</FieldError>
                  )}
                </Field>
              </FieldGroup>
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setSelectedInvoice(null)}
              disabled={saving}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              className="min-h-11 gap-2"
              onClick={savePayment}
              disabled={saving || !paymentIsValid}
            >
              <HandCoins data-icon="inline-start" aria-hidden="true" />
              {saving ? t("common.saving") : t("debt.confirmPayment")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
