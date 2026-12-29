import { Layers } from 'lucide-react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';

interface ModulePlaceholderProps {
  title: string;
  phase: string;
  description: string;
}

export function ModulePlaceholderPage({ title, phase, description }: ModulePlaceholderProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-main">{title}</h1>
          <p className="text-sm text-muted">{description}</p>
        </div>
        <Badge variant="primary">{phase}</Badge>
      </div>

      <Card>
        <EmptyState
          icon={<Layers className="w-6 h-6" />}
          title={`${title} workspace initialized`}
          description={`The database schema and route shell for ${title} are ready. Full API workflows will be implemented in ${phase} per PLAN.md.`}
        />
      </Card>
    </div>
  );
}

