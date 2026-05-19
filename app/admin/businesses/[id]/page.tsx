"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { notFound, useParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowDown,
  ArrowUp,
  Edit,
  Eye,
  EyeOff,
  Plus,
  Rocket,
  Trash2,
} from "lucide-react"

import api from "@/lib/api"
import { DashboardLayout } from "@/components/dashboard-layout"
import { ScreenLoader } from "@/components/app-loader"
import { AssignEquityDialog } from "@/components/assign-equity-dialog"
import { BusinessSectionEditorDialog } from "@/components/business-section-editor-dialog"
import {
  BusinessDocumentList,
  BusinessSectionRenderer,
} from "@/components/business-section-renderer"
import { CreateEditBusinessDialog } from "@/components/create-edit-business-dialog"
import { CreateUserDialog } from "@/components/create-user-dialog"
import { Button } from "@/components/ui/button"
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog"
import { NotFoundContent } from "@/components/not-found-content"
import {
  normalizeBusinessDocuments,
  normalizeBusinessSections,
  SECTION_TYPE_LABELS,
  SECTION_VISIBILITY_LABELS,
  type BusinessSection,
} from "@/lib/business-profile"
import {
  fetchAdminUsers,
  fetchBusinessInvestors,
  fetchBusinessOwners,
  fetchManageableBusiness,
} from "@/lib/management-data"
import { useAppSelector } from "@/lib/store/hooks"

function moveSection(
  sections: BusinessSection[],
  sectionId: string,
  direction: "up" | "down"
) {
  const currentIndex = sections.findIndex((section) => section.id === sectionId)
  if (currentIndex === -1) return sections.map((section) => section.id)

  const nextIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1
  if (nextIndex < 0 || nextIndex >= sections.length) {
    return sections.map((section) => section.id)
  }

  const reordered = [...sections]
  const [item] = reordered.splice(currentIndex, 1)
  reordered.splice(nextIndex, 0, item)
  return reordered.map((section) => section.id)
}

export default function AdminBusinessDetailPage() {
  const params = useParams<{ id: string }>()
  const { user, isLoading: authLoading } = useAppSelector((state) => state.auth)
  const queryClient = useQueryClient()
  const businessId = params.id

  const [isEditBusinessOpen, setIsEditBusinessOpen] = useState(false)
  const [isCreateInvestorOpen, setIsCreateInvestorOpen] = useState(false)
  const [isAssignEquityOpen, setIsAssignEquityOpen] = useState(false)
  const [isSectionEditorOpen, setIsSectionEditorOpen] = useState(false)
  const [editingSection, setEditingSection] = useState<BusinessSection | null>(null)
  const [selectedOwnerId, setSelectedOwnerId] = useState("")
  const [selectedAssignment, setSelectedAssignment] = useState<{
    investorId?: string
    investedAmount?: number
    shares?: number
    equityPercentage?: number
  } | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    title: string
    description: string
    confirmLabel: string
    confirmVariant?: "default" | "destructive" | "outline"
    action: () => void
  } | null>(null)

  const isAdmin = user?.baseRole === "admin" || user?.baseRole === "super_admin"
  const isOwner = user?.baseRole === "owner"
  const isManager = isAdmin || isOwner

  const canAssignEquity = Boolean(user?.permissions?.includes("investor.assign_equity"))
  const canRevokeEquity = Boolean(user?.permissions?.includes("investor.revoke_equity"))
  const canCreateInvestor = Boolean(user?.permissions?.includes("investor.create"))
  const canUpdateBusiness = Boolean(user?.permissions?.includes("business.update"))
  const canPublishBusiness = Boolean(user?.permissions?.includes("business.publish"))
  const canDeleteBusiness = Boolean(user?.permissions?.includes("business.delete"))
  const canAssignOwner = Boolean(user?.permissions?.includes("owner.assign_business"))
  const canRevokeOwner = Boolean(user?.permissions?.includes("owner.revoke_business"))
  const canCreateSection = Boolean(user?.permissions?.includes("business.section.create"))
  const canUpdateSection = Boolean(user?.permissions?.includes("business.section.update"))
  const canDeleteSection = Boolean(user?.permissions?.includes("business.section.delete"))
  const canUploadDocument = Boolean(user?.permissions?.includes("document.upload"))

  const { data: businessData, isLoading } = useQuery({
    queryKey: ["manageable-business", businessId],
    queryFn: () => fetchManageableBusiness(businessId),
    enabled: !authLoading && isManager,
  })

  const { data: investors = [] } = useQuery({
    queryKey: ["business-investors", businessId],
    queryFn: () => fetchBusinessInvestors(businessId),
    enabled: !authLoading && isManager,
  })

  const { data: owners = [] } = useQuery({
    queryKey: ["business-owners", businessId],
    queryFn: () => fetchBusinessOwners(businessId),
    enabled: !authLoading && isManager,
  })

  const { data: ownersData } = useQuery({
    queryKey: ["admin-owners"],
    queryFn: () => fetchAdminUsers("owner"),
    enabled: !authLoading && isAdmin,
  })

  const business = businessData?.business
  const sections = useMemo(
    () => normalizeBusinessSections(businessData?.sections),
    [businessData?.sections]
  )
  const documents = useMemo(
    () => normalizeBusinessDocuments(businessData?.documents),
    [businessData?.documents]
  )
  const standaloneDocuments = useMemo(
    () => documents.filter((document) => !document.sectionId),
    [documents]
  )
  const ownerOptions = ownersData?.owners || []
  const hasDraftProfileChanges = sections.some((section) => section.hasDraft)

  const assignOwnerMutation = useMutation({
    mutationFn: async (ownerId: string) => {
      await api.post("/owners/assign", { ownerId, businessId })
    },
    onSuccess: () => {
      setSelectedOwnerId("")
      queryClient.invalidateQueries({ queryKey: ["business-owners", businessId] })
      queryClient.invalidateQueries({ queryKey: ["manageable-business", businessId] })
    },
  })

  const revokeOwnerMutation = useMutation({
    mutationFn: async (ownerId: string) => {
      await api.delete("/owners/revoke", { data: { ownerId, businessId } })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-owners", businessId] })
      queryClient.invalidateQueries({ queryKey: ["manageable-business", businessId] })
    },
  })

  const togglePublishMutation = useMutation({
    mutationFn: async () => {
      await api.patch(`/businesses/${businessId}/publish`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manageable-business", businessId] })
      queryClient.invalidateQueries({ queryKey: ["admin-businesses"] })
    },
  })

  const publishProfileMutation = useMutation({
    mutationFn: async () => {
      await api.patch(`/businesses/${businessId}/profile/publish`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manageable-business", businessId] })
      if (business?.slug) {
        queryClient.invalidateQueries({ queryKey: ["business", business.slug] })
        queryClient.invalidateQueries({
          queryKey: ["accessible-business", business.slug],
        })
      }
    },
  })

  const deleteBusinessMutation = useMutation({
    mutationFn: async () => {
      await api.delete(`/businesses/${businessId}`)
    },
    onSuccess: () => {
      window.location.href = "/admin/businesses"
    },
  })

  const reorderSectionsMutation = useMutation({
    mutationFn: async (sectionIds: string[]) => {
      await api.patch(`/businesses/${businessId}/sections/reorder`, { sectionIds })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manageable-business", businessId] })
    },
  })

  const deleteSectionMutation = useMutation({
    mutationFn: async (sectionId: string) => {
      await api.delete(`/businesses/${businessId}/sections/${sectionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manageable-business", businessId] })
    },
  })

  if (authLoading) {
    return (
      <DashboardLayout type="admin">
        <ScreenLoader
          title="Restoring session"
          description="Loading your management workspace."
          className="min-h-[70vh] bg-transparent"
        />
      </DashboardLayout>
    )
  }

  if (!isManager) {
    return <NotFoundContent />
  }

  if (!isLoading && !business) {
    notFound()
  }

  return (
    <DashboardLayout
      type="admin"
      title={business?.name || "Business"}
      subtitle={business?.tagline || "Business profile"}
      breadcrumbItems={[
        { label: "Admin", href: "/admin" },
        { label: "Businesses", href: "/admin/businesses" },
        { label: business?.name || "Business" },
      ]}
      actions={
        <>
          <Button
            variant="outline"
            onClick={() => setIsAssignEquityOpen(true)}
            disabled={!business || !canAssignEquity}
          >
            <Plus className="mr-2 h-4 w-4" />
            Assign Equity
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsCreateInvestorOpen(true)}
            disabled={!canCreateInvestor}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create Investor
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setEditingSection(null)
              setIsSectionEditorOpen(true)
            }}
            disabled={!canCreateSection}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Section
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsEditBusinessOpen(true)}
            disabled={!canUpdateBusiness}
          >
            <Edit className="mr-2 h-4 w-4" />
            Edit Business
          </Button>
        </>
      }
    >
      <div className="space-y-6 p-6 lg:p-8">
        <CreateEditBusinessDialog
          isOpen={isEditBusinessOpen}
          onClose={() => setIsEditBusinessOpen(false)}
          businessId={businessId}
          currentUserRole={isAdmin ? "admin" : "owner"}
          canManageOwners={isAdmin}
        />
        <CreateUserDialog
          isOpen={isCreateInvestorOpen}
          onClose={() => setIsCreateInvestorOpen(false)}
          currentUserRole={isAdmin ? "admin" : "owner"}
          forcedRole="investor"
          allowOwnerCreation={false}
        />
        <AssignEquityDialog
          isOpen={isAssignEquityOpen}
          onClose={() => {
            setIsAssignEquityOpen(false)
            setSelectedAssignment(null)
          }}
          preselectedBusinessId={businessId}
          preselectedInvestorId={selectedAssignment?.investorId}
          initialValues={selectedAssignment || undefined}
          lockBusiness
          lockInvestor={Boolean(selectedAssignment?.investorId)}
          title={selectedAssignment ? "Edit Equity" : "Assign Equity"}
          description={
            selectedAssignment
              ? "Update the investor allocation for this business."
              : "Grant an investor access and equity in this business."
          }
          submitLabel={selectedAssignment ? "Save Equity" : "Assign Equity"}
        />
        <BusinessSectionEditorDialog
          isOpen={isSectionEditorOpen}
          onClose={() => {
            setIsSectionEditorOpen(false)
            setEditingSection(null)
          }}
          businessId={businessId}
          section={editingSection}
          documents={documents}
          canUploadDocuments={canUploadDocument}
        />

        {isLoading || !business ? (
          <ScreenLoader
            title="Loading business details"
            description="Preparing the management view."
            compact
            className="bg-transparent"
          />
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="gradient-card rounded-xl border border-border p-6 lg:col-span-2">
                <h2 className="mb-4 text-lg font-semibold text-foreground">
                  Business Overview
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Business Group</p>
                    <p className="mt-1 font-medium text-foreground">{business.sector}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Stage</p>
                    <p className="mt-1 font-medium text-foreground">{business.stage}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Capital Ask</p>
                    <p className="mt-1 font-medium text-foreground">
                      ₹{Number(business.fundingAsk || 0).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Status</p>
                    <p className="mt-1 font-medium text-foreground">
                      {business.isPublished ? "Published" : "Draft"}
                    </p>
                  </div>
                </div>
                <div className="mt-6 space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Description</p>
                    <p className="mt-1 text-sm text-foreground">
                      {business.description || "No description available."}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Use of Funds</p>
                    <p className="mt-1 text-sm text-foreground">
                      {business.useOfFunds || "No funding allocation notes yet."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="gradient-card rounded-xl border border-border p-6">
                <h2 className="mb-4 text-lg font-semibold text-foreground">Actions</h2>
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={!canPublishBusiness || !hasDraftProfileChanges}
                    onClick={() =>
                      setPendingAction({
                        title: "Publish profile changes",
                        description:
                          "This will make all drafted profile sections live on the public and investor-facing pages.",
                        confirmLabel: "Publish Profile",
                        action: () => publishProfileMutation.mutate(),
                      })
                    }
                  >
                    <Rocket className="mr-2 h-4 w-4" />
                    Publish Profile Changes
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={!canPublishBusiness}
                    onClick={() =>
                      setPendingAction({
                        title: business.isPublished
                          ? "Unpublish business"
                          : "Publish business",
                        description: business.isPublished
                          ? "This will hide the business from public listings and move it back to draft."
                          : "This will make the business visible in public listings.",
                        confirmLabel: business.isPublished ? "Unpublish" : "Publish",
                        action: () => togglePublishMutation.mutate(),
                      })
                    }
                  >
                    {business.isPublished ? (
                      <Eye className="mr-2 h-4 w-4" />
                    ) : (
                      <EyeOff className="mr-2 h-4 w-4" />
                    )}
                    {business.isPublished ? "Unpublish Business" : "Publish Business"}
                  </Button>
                  {isAdmin && canDeleteBusiness ? (
                    <Button
                      variant="destructive"
                      className="w-full justify-start"
                      onClick={() =>
                        setPendingAction({
                          title: "Delete business",
                          description:
                            "This will permanently remove the business and its owner assignments.",
                          confirmLabel: "Delete Business",
                          confirmVariant: "destructive",
                          action: () => deleteBusinessMutation.mutate(),
                        })
                      }
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Business
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <div className="gradient-card rounded-xl border border-border p-6 xl:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">
                      Profile Sections
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Manage the public and investor-facing profile layout for this business.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingSection(null)
                      setIsSectionEditorOpen(true)
                    }}
                    disabled={!canCreateSection}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Section
                  </Button>
                </div>

                <div className="space-y-3">
                  {sections.length ? (
                    sections.map((section, index) => (
                      <div
                        key={section.id}
                        className="rounded-xl border border-border bg-card/40 p-4"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-medium text-foreground">
                                {section.title}
                              </h3>
                              <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
                                {SECTION_TYPE_LABELS[section.type]}
                              </span>
                              <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
                                {SECTION_VISIBILITY_LABELS[section.visibility]}
                              </span>
                              {!section.isEnabled ? (
                                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-600">
                                  Disabled
                                </span>
                              ) : null}
                              {section.hasDraft ? (
                                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs text-sky-600">
                                  Draft changes
                                </span>
                              ) : null}
                            </div>
                            {section.description ? (
                              <p className="mt-2 text-sm text-muted-foreground">
                                {section.description}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              disabled={!canUpdateSection || index === 0}
                              onClick={() =>
                                reorderSectionsMutation.mutate(
                                  moveSection(sections, section.id, "up")
                                )
                              }
                            >
                              <ArrowUp className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              disabled={!canUpdateSection || index === sections.length - 1}
                              onClick={() =>
                                reorderSectionsMutation.mutate(
                                  moveSection(sections, section.id, "down")
                                )
                              }
                            >
                              <ArrowDown className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!canUpdateSection}
                              onClick={() => {
                                setEditingSection(section)
                                setIsSectionEditorOpen(true)
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!canDeleteSection}
                              onClick={() =>
                                setPendingAction({
                                  title: "Remove section",
                                  description: section.hasDraft || !section.publishedAt
                                    ? "This will remove the section from the draft profile."
                                    : "This will disable the section until the next profile publish.",
                                  confirmLabel: "Remove Section",
                                  confirmVariant: "destructive",
                                  action: () => deleteSectionMutation.mutate(section.id),
                                })
                              }
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                      No profile sections yet. Add a section to start building the
                      due-diligence page for this business.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6 xl:col-span-2">
                <BusinessSectionRenderer
                  sections={sections}
                  audience="manage"
                  showVisibilityBadges
                />
                <BusinessDocumentList
                  documents={standaloneDocuments}
                  audience="manage"
                  title="Standalone Documents"
                  description="Documents not currently attached to a specific profile section."
                />
              </div>

              <div className="gradient-card rounded-xl border border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-foreground">Owners</h2>
                </div>
                {isAdmin && canAssignOwner ? (
                  <div className="mb-4 flex gap-3">
                    <select
                      value={selectedOwnerId}
                      onChange={(event) => setSelectedOwnerId(event.target.value)}
                      className="h-10 flex-1 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                    >
                      <option value="">Assign owner...</option>
                      {ownerOptions.map((owner: any) => (
                        <option key={owner._id} value={owner._id}>
                          {owner.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      onClick={() =>
                        setPendingAction({
                          title: "Assign owner",
                          description:
                            "This will grant the selected owner management access to this business.",
                          confirmLabel: "Assign Owner",
                          action: () => assignOwnerMutation.mutate(selectedOwnerId),
                        })
                      }
                      disabled={!selectedOwnerId || !canAssignOwner}
                    >
                      Assign
                    </Button>
                  </div>
                ) : null}
                <div className="space-y-3">
                  {owners.map((record: any) => (
                    <div
                      key={record._id}
                      className="flex items-center justify-between rounded-lg border border-border p-4"
                    >
                      <div>
                        {isAdmin ? (
                          <Link
                            href={`/admin/owners/${record.ownerId?._id}`}
                            className="font-medium text-foreground hover:text-primary"
                          >
                            {record.ownerId?.name || "Unknown Owner"}
                          </Link>
                        ) : (
                          <p className="font-medium text-foreground">
                            {record.ownerId?.name || "Unknown Owner"}
                          </p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {record.ownerId?.email || ""}
                        </p>
                      </div>
                      {isAdmin && canRevokeOwner ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPendingAction({
                              title: "Revoke owner access",
                              description:
                                "This will remove the owner from this business. At least one owner must remain.",
                              confirmLabel: "Revoke Owner",
                              action: () => revokeOwnerMutation.mutate(record.ownerId?._id),
                            })
                          }
                        >
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div className="gradient-card rounded-xl border border-border p-6">
                <h2 className="mb-4 text-lg font-semibold text-foreground">Investors</h2>
                <div className="space-y-3">
                  {investors.map((record: any) => (
                    <div
                      key={record._id}
                      className="rounded-lg border border-border p-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <Link
                            href={`/admin/investors/${record.investorId?._id}`}
                            className="font-medium text-foreground hover:text-primary"
                          >
                            {record.investorId?.name || "Unknown Investor"}
                          </Link>
                          <p className="text-sm text-muted-foreground">
                            {record.investorId?.email || ""}
                          </p>
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          {record.equityPercentage || 0}%
                        </p>
                      </div>
                      <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                        <p>
                          Invested: ₹
                          {Number(record.investedAmount || 0).toLocaleString()}
                        </p>
                        <p>Shares: {Number(record.shares || 0).toLocaleString()}</p>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!canAssignEquity}
                          onClick={() => {
                            setSelectedAssignment({
                              investorId: record.investorId?._id,
                              investedAmount: Number(record.investedAmount || 0),
                              shares: Number(record.shares || 0),
                              equityPercentage: Number(record.equityPercentage || 0),
                            })
                            setIsAssignEquityOpen(true)
                          }}
                        >
                          Edit Equity
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!canRevokeEquity}
                          onClick={() =>
                            setPendingAction({
                              title: "Revoke investor access",
                              description:
                                "This will remove the investor's access and equity allocation from this business.",
                              confirmLabel: "Revoke Access",
                              action: () =>
                                api
                                  .delete("/access/revoke", {
                                    data: {
                                      investorId: record.investorId?._id,
                                      businessId,
                                    },
                                  })
                                  .then(() => {
                                    queryClient.invalidateQueries({
                                      queryKey: ["business-investors", businessId],
                                    })
                                    queryClient.invalidateQueries({
                                      queryKey: ["admin-user", record.investorId?._id],
                                    })
                                  }),
                            })
                          }
                        >
                          Revoke Access
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
        <ConfirmationDialog
          isOpen={Boolean(pendingAction)}
          onClose={() => setPendingAction(null)}
          onConfirm={() => {
            pendingAction?.action()
            setPendingAction(null)
          }}
          title={pendingAction?.title || "Confirm action"}
          description={pendingAction?.description || ""}
          confirmLabel={pendingAction?.confirmLabel || "Confirm"}
          confirmVariant={pendingAction?.confirmVariant}
          isPending={
            assignOwnerMutation.isPending ||
            revokeOwnerMutation.isPending ||
            togglePublishMutation.isPending ||
            publishProfileMutation.isPending ||
            deleteBusinessMutation.isPending ||
            reorderSectionsMutation.isPending ||
            deleteSectionMutation.isPending
          }
        />
      </div>
    </DashboardLayout>
  )
}
