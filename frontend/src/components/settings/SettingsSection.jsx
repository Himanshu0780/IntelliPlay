import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card'

export default function SettingsSection({ icon: Icon, title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-alt">
            <Icon className="h-4 w-4 text-content-muted" />
          </div>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
