"use client"

import { use, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Building2, FileText, ShieldAlert, TrendingUp, Users, X } from "lucide-react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"

import api from "@/lib/api"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { ScreenLoader } from "@/components/app-loader"
import { Button } from "@/components/ui/button"
import { ErrorState } from "@/components/ui/error-state"
import { Input } from "@/components/ui/input"
import { BusinessDocumentList, BusinessSectionRenderer } from "@/components/business-section-renderer"
import {
  normalizeBusinessDocuments,
  normalizeBusinessSections,
} from "@/lib/business-profile"
import { getUserFacingErrorMessage } from "@/lib/errors/user-facing-errors"

function formatFundingAsk(amount?: number) {
  if (!amount) return "TBD"
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  return `₹${amount.toLocaleString()}`
}

export default function BusinessProfilePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const resolvedParams = use(params)
  const [isInterestModalOpen, setIsInterestModalOpen] = useState(false)
  const [interestForm, setInterestForm] = useState({
    name: "",
    email: "",
    message: "",
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ["business", resolvedParams.id],
    queryFn: async () => {
      const res = await api.get(`/businesses/${resolvedParams.id}`)
      return res.data.data
    },
  })

  const business = data?.business
  const sections = useMemo(
    () => normalizeBusinessSections(data?.sections),
    [data?.sections]
  )
  const documents = useMemo(
    () => normalizeBusinessDocuments(data?.documents),
    [data?.documents]
  )
  const standaloneDocuments = useMemo(
    () => documents.filter((document) => !document.sectionId),
    [documents]
  )

  const showPriceDisclaimer =
    Boolean(business?.fundingAsk) ||
    sections.some((section) =>
      ["financial_table", "metrics_grid", "ipo_status"].includes(section.type)
    )

  const submitInterest = useMutation({
    mutationFn: async (payload: {
      name: string
      email: string
      message: string
    }) => {
      if (!business?._id) {
        throw new Error("Business is not ready yet.")
      }

      const res = await api.post("/requests/interest", {
        businessId: business._id,
        name: payload.name,
        email: payload.email,
        message: payload.message,
      })
      return res.data
    },
    onSuccess: () => {
      setInterestForm({ name: "", email: "", message: "" })
    },
  })

  const handleInterestSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    submitInterest.mutate(interestForm)
  }

  if (isLoading) {
    return (
      <main className="min-h-screen">
        <Navbar />
        <div className="px-4 pb-16 pt-24 md:px-6">
          <div className="mx-auto max-w-[1100px]">
            <ScreenLoader
              title="Loading business"
              description="Fetching the latest company profile."
              className="min-h-[60vh] bg-transparent"
            />
          </div>
        </div>
        <Footer />
      </main>
    )
  }

  if (error || !business) {
    return (
      <main className="min-h-screen">
        <Navbar />
        <div className="px-4 pb-16 pt-24 md:px-6">
          <div className="mx-auto max-w-[1100px] py-20">
            <ErrorState
              title="Business not found"
              message="This business profile is unavailable or has been unpublished."
              actionLabel="Back to businesses"
              onAction={() => {
                window.location.href = "/businesses"
              }}
            />
          </div>
        </div>
        <Footer />
      </main>
    )
  }

  return (
    <main className="min-h-screen">
      <Navbar />

      <div className="px-4 pb-16 pt-24 md:px-6">
        <div className="mx-auto max-w-[1200px]">
          <Link
            href="/businesses"
            className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Businesses
          </Link>

          <div className="grid gap-8 lg:grid-cols-[1fr,320px]">
            <div className="space-y-8">
              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="gradient-card rounded-xl border border-border p-6 md:p-8"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-secondary text-4xl">
                    {business.logo || "🏢"}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
                        {business.sector}
                      </span>
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
                        {business.stage}
                      </span>
                    </div>
                    <h1 className="mt-3 text-3xl font-semibold text-foreground">
                      {business.name}
                    </h1>
                    {business.tagline ? (
                      <p className="mt-2 text-muted-foreground">{business.tagline}</p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-border bg-card/60 p-4">
                    <p className="text-sm text-muted-foreground">Capital Ask</p>
                    <p className="mt-2 text-2xl font-semibold text-primary">
                      {formatFundingAsk(business.fundingAsk)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card/60 p-4">
                    <p className="text-sm text-muted-foreground">Revenue Range</p>
                    <p className="mt-2 text-lg font-semibold text-foreground">
                      {business.metrics?.revenueRange || "TBD"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card/60 p-4">
                    <p className="text-sm text-muted-foreground">User Base</p>
                    <p className="mt-2 text-lg font-semibold text-foreground">
                      {business.metrics?.userBase || "TBD"}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Button onClick={() => setIsInterestModalOpen(true)}>
                    Express Interest
                  </Button>
                </div>
              </motion.section>

              <section className="grid gap-6 md:grid-cols-2">
                <div className="gradient-card rounded-xl border border-border p-6">
                  <h2 className="text-lg font-semibold text-foreground">
                    Business Summary
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {business.description || "Business summary will be published soon."}
                  </p>
                </div>
                <div className="gradient-card rounded-xl border border-border p-6">
                  <h2 className="text-lg font-semibold text-foreground">Use of Funds</h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {business.useOfFunds || "Use-of-funds detail has not been published yet."}
                  </p>
                </div>
              </section>

              <section className="grid gap-6 md:grid-cols-2">
                <div className="gradient-card rounded-xl border border-border p-6">
                  <h2 className="text-lg font-semibold text-foreground">The Problem</h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {business.problem || "Problem statement pending."}
                  </p>
                </div>
                <div className="gradient-card rounded-xl border border-border p-6">
                  <h2 className="text-lg font-semibold text-foreground">The Solution</h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {business.solution || "Solution details pending."}
                  </p>
                </div>
              </section>

              {showPriceDisclaimer ? (
                <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
                  <div className="flex gap-3">
                    <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-500" />
                    <div>
                      <h2 className="font-medium text-foreground">
                        Unlisted investment disclosure
                      </h2>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        Prices, valuation references, and fundraising figures on this
                        page are indicative only. They are not exchange-traded prices,
                        may be illiquid, and do not guarantee any future IPO or exit
                        outcome.
                      </p>
                    </div>
                  </div>
                </section>
              ) : null}

              <BusinessSectionRenderer sections={sections} audience="public" />

              <BusinessDocumentList
                documents={standaloneDocuments}
                audience="public"
                title="Public Documents"
                description="Publicly visible diligence files and supporting materials."
              />
            </div>

            <aside className="space-y-6">
              <div className="gradient-card sticky top-24 rounded-xl border border-border p-5">
                <h2 className="text-lg font-semibold text-foreground">Quick Facts</h2>
                <div className="mt-5 space-y-4">
                  {[
                    {
                      label: "Business Group",
                      value: business.sector || "Not set",
                      icon: Building2,
                    },
                    {
                      label: "Stage",
                      value: business.stage || "Not set",
                      icon: TrendingUp,
                    },
                    {
                      label: "Founding Team",
                      value: `${business.team?.length || 0} members`,
                      icon: Users,
                    },
                    {
                      label: "Pitch Materials",
                      value: documents.length
                        ? `${documents.length} file${documents.length === 1 ? "" : "s"}`
                        : "No documents yet",
                      icon: FileText,
                    },
                  ].map((item) => (
                    <div key={item.label} className="flex items-start gap-3">
                      <item.icon className="mt-0.5 h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                        <p className="text-sm font-medium text-foreground">
                          {item.value}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {isInterestModalOpen ? (
        <div className="fixed inset-0 z-50 bg-background/80 p-4 backdrop-blur-sm">
          <div className="flex min-h-full items-center justify-center">
            <div className="gradient-card w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl">
              <div className="flex items-center justify-between border-b border-border p-6">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">
                    Express Interest
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Send your interest to the review queue for this business.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsInterestModalOpen(false)
                    if (!submitInterest.isSuccess) {
                      setInterestForm({ name: "", email: "", message: "" })
                    }
                    submitInterest.reset()
                  }}
                  className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  aria-label="Close express interest modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleInterestSubmit} className="space-y-5 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">
                      Name
                    </label>
                    <Input
                      value={interestForm.name}
                      onChange={(event) =>
                        setInterestForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      placeholder="Your name"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">
                      Email
                    </label>
                    <Input
                      type="email"
                      value={interestForm.email}
                      onChange={(event) =>
                        setInterestForm((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-foreground">
                    Message
                  </label>
                  <textarea
                    value={interestForm.message}
                    onChange={(event) =>
                      setInterestForm((current) => ({
                        ...current,
                        message: event.target.value,
                      }))
                    }
                    placeholder="Tell us what you want to review or why this company is relevant to you."
                    className="min-h-28 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                  />
                </div>

                {submitInterest.error ? (
                  <p className="text-sm text-destructive">
                    {getUserFacingErrorMessage(submitInterest.error)}
                  </p>
                ) : null}

                {submitInterest.isSuccess ? (
                  <p className="text-sm text-emerald-600">
                    Interest submitted. The team can now review and follow up.
                  </p>
                ) : null}

                <div className="flex justify-end gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsInterestModalOpen(false)
                      submitInterest.reset()
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" loading={submitInterest.isPending}>
                    Submit Interest
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      <Footer />
    </main>
  )
}
