export default function ClinicalLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen w-full flex flex-col bg-background text-foreground antialiased overflow-x-hidden">
      {children}
    </div>
  )
}
