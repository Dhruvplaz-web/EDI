import { ShieldAlert, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { cookies } from "next/headers"
import { ThemeToggle } from "@/components/theme-toggle"

export default async function UnauthorizedPage() {
  const cookieStore = await cookies()
  const role = cookieStore.get("user_role")?.value

  let fallbackRoute = "/login"
  if (role) {
    if (['clinician', 'specialist', 'nurse', 'medical_assistant'].includes(role)) fallbackRoute = "/clinical/queue"
    else if (['patient', 'guardian'].includes(role)) fallbackRoute = "/patient/dashboard"
    else if (['billing_admin', 'clinic_manager'].includes(role)) fallbackRoute = "/operations/dashboard"
    else if (['it_support', 'super_admin'].includes(role)) fallbackRoute = "/admin/dashboard"
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-foreground p-6 font-sans">
      <div className="max-w-4xl w-full mx-auto flex justify-end">
        <ThemeToggle variant="pill" />
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl shadow-sm p-8 text-center">
          <div className="w-16 h-16 bg-destructive/10 border border-destructive/25 rounded-full flex items-center justify-center mx-auto mb-5 text-destructive">
            <ShieldAlert className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-[22px] font-medium text-foreground mb-2">Access denied</h1>
          <p className="text-[13px] text-muted-foreground mb-8 leading-relaxed">
            Your current security clearance ({role || 'Guest'}) does not authorize access to this workspace route. This event has been logged cleanly.
          </p>
          <Link
            href={fallbackRoute}
            className="inline-flex items-center justify-center w-full h-10 bg-foreground text-background px-6 rounded-lg font-medium text-[13px] hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="mr-2 h-4 w-4" strokeWidth={1.5} />
            Return to authorized dashboard
          </Link>
        </div>
      </div>
      <div className="h-8" />
    </div>
  )
}
