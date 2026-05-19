"use client"

import { useMemo } from "react"
import Link from "next/link"
import { notFound, useParams } from "next/navigation"
import { ArrowLeft, Building2, FileText, ShieldAlert, TrendingUp, Users } from "lucide-react"
import { useQuery } from "@tanstack/react-query"

import api from "@/lib/api"
import { DashboardLayout } from "@/components/dashboard-layout"
import { ScreenLoader } from "@/components/app-loader"
import { BusinessDocumentList, BusinessSectionRenderer } from "@/components/business-section-renderer"
import {
  normalizeBusinessDocuments,
  normalizeBusinessSections,
} from "@/lib/business-profile"
import { fetchAccessibleBusiness } from "@/lib/management-data"

function formatCurrency(amount?: number) {
  if (!amount) return "₹0"
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  return `₹${amount.toLocaleString()}`
}

export default function InvestorBusinessDetailPage() {
  const params = useParams<{ id: string }>()
  const businessSlug = params.id

  const { data: portfolioData, isLoading: portfolioLoading } = useQuery({
    queryKey: ["my-businesses"],
    queryFn: async () => {
      const res = await api.get("/access/my-businesses")
      return res.data.data.businesses
    },
  })

  const portfolioEntry = useMemo(
    () =>
      portfolioData?.find((entry: any) => entry.business?.slug === businessSlug),
    [businessSlug, portfolioData]
  )

  const { data: businessData, isLoading: businessLoading } = useQuery({
    queryKey: ["accessible-business", businessSlug],
    queryFn: () => fetchAccessibleBusiness(businessSlug),
  })

  if (!portfolioLoading && !portfolioEntry) {
    notFound()
  }

  const business = businessData?.business || portfolioEntry?.business
  const sections = normalizeBusinessSections(businessData?.sections)
  const documents = normalizeBusinessDocuments(businessData?.documents)
  const standaloneDocuments = documents.filter((document) => !document.sectionId)
  const isLoading = portfolioLoading || businessLoading

  if (isLoading || !business) {
    return (
      <DashboardLayout>
        <ScreenLoader
          title="Loading business details"
          description="Preparing your investor access view."
          className="min-h-[60vh] bg-transparent"
        />
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout
      title={business.name}
      subtitle={business.tagline || "Investor access view"}
    >
      <div className="space-y-8 p-6 lg:p-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <section className="gradient-card rounded-xl border border-border p-6 md:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-3xl">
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

          <div className="mt-6 grid gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-border bg-card/60 p-4">
              <p className="text-sm text-muted-foreground">Your Investment</p>
              <p className="mt-2 text-xl font-semibold text-primary">
                {formatCurrency(portfolioEntry?.investedAmount)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-4">
              <p className="text-sm text-muted-foreground">Your Equity</p>
              <p className="mt-2 text-xl font-semibold text-foreground">
                {portfolioEntry?.equityPercentage || 0}%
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
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="gradient-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground">Business Summary</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {business.description || "Business summary will be available soon."}
            </p>
          </div>
          <div className="gradient-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground">Use of Funds</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {business.useOfFunds || "Use-of-funds detail has not been shared yet."}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-5">
          <div className="flex gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-sky-500" />
            <div>
              <h2 className="font-medium text-foreground">Investor access notice</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                This view may include investor-only materials. Document access and
                downloads should be treated as confidential and are tied to your
                assigned investment access.
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-4">
          {[
            {
              label: "Capital Ask",
              value: formatCurrency(business.fundingAsk),
              icon: TrendingUp,
            },
            {
              label: "Team Size",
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
            {
              label: "Sector",
              value: business.sector || "Not set",
              icon: Building2,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="gradient-card rounded-xl border border-border p-4"
            >
              <item.icon className="mb-2 h-5 w-5 text-primary" />
              <p className="text-lg font-semibold text-foreground">{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </div>
          ))}
        </section>

        <BusinessSectionRenderer sections={sections} audience="investor" />

        <BusinessDocumentList
          documents={standaloneDocuments}
          audience="investor"
          title="Documents"
          description="Investor-visible due diligence materials and supporting files."
        />
      </div>
    </DashboardLayout>
  )
}
