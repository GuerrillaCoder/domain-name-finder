'use client';

import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Loader2, Search, Sparkles, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProgressBarProps {
  targetCount: number;
  currentCount: number;
  phase: 'idle' | 'generating' | 'checking' | 'complete';
  suggestionsGenerated?: number;
  domainsChecked?: number;
  className?: string;
}

export function ProgressBar({
  targetCount,
  currentCount,
  phase,
  suggestionsGenerated = 0,
  domainsChecked = 0,
  className
}: ProgressBarProps) {
  const progress = targetCount > 0 ? (currentCount / targetCount) * 100 : 0;

  const phaseConfig = {
    idle: {
      icon: <Search className="h-4 w-4" />,
      label: 'Ready to search',
      color: 'text-muted-foreground',
      bgColor: 'bg-muted',
      showSpinner: false,
    },
    generating: {
      icon: <Sparkles className="h-4 w-4" />,
      label: 'Generating domain names',
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      showSpinner: true,
    },
    checking: {
      icon: <Target className="h-4 w-4" />,
      label: 'Checking availability',
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50',
      showSpinner: true,
    },
    complete: {
      icon: <CheckCircle2 className="h-4 w-4" />,
      label: 'Search complete',
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      showSpinner: false,
    },
  };

  const config = phaseConfig[phase];

  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardContent className="p-6">
        <div className="space-y-4">
          {/* Phase indicator */}
          <div className="flex items-center justify-between">
            <div className={cn('flex items-center gap-2', config.color)}>
              {config.showSpinner ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                config.icon
              )}
              <span className="font-medium">{config.label}</span>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Progress:</span>
              <span className="font-semibold">
                {currentCount} / {targetCount}
              </span>
              <Badge variant="secondary">
                {Math.round(progress)}%
              </Badge>
            </div>
          </div>

          {/* Progress bar */}
          <Progress value={progress} className="h-3" />

          {/* Statistics */}
          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">
                {suggestionsGenerated}
              </div>
              <div className="text-xs text-muted-foreground">
                Suggestions Generated
              </div>
            </div>

            <div className="text-center border-x">
              <div className="text-2xl font-bold text-primary">
                {domainsChecked}
              </div>
              <div className="text-xs text-muted-foreground">
                Domains Checked
              </div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-primary">
                {currentCount}
              </div>
              <div className="text-xs text-muted-foreground">
                Available Found
              </div>
            </div>
          </div>

          {/* Phase-specific messages */}
          {phase === 'generating' && suggestionsGenerated > 0 && (
            <div className={cn('text-sm p-3 rounded-md', config.bgColor)}>
              <p className={config.color}>
                Generated {suggestionsGenerated} creative domain suggestions...
              </p>
            </div>
          )}

          {phase === 'checking' && domainsChecked > 0 && (
            <div className={cn('text-sm p-3 rounded-md', config.bgColor)}>
              <p className={config.color}>
                Checked {domainsChecked} domain combinations for availability...
              </p>
            </div>
          )}

          {phase === 'complete' && (
            <div className={cn('text-sm p-3 rounded-md', config.bgColor)}>
              <p className={config.color}>
                ✨ Found {currentCount} available domains out of {domainsChecked} checked!
              </p>
            </div>
          )}

          {/* Estimated time remaining */}
          {phase === 'checking' && domainsChecked > 0 && (
            <div className="text-xs text-muted-foreground text-center">
              {(() => {
                const remaining = targetCount - currentCount;
                const rate = domainsChecked > 0 ? currentCount / domainsChecked : 0;
                const estimatedChecksNeeded = rate > 0 ? remaining / rate : 0;
                const estimatedSeconds = Math.ceil(estimatedChecksNeeded * 0.5); // Assume 0.5s per check

                if (estimatedSeconds > 60) {
                  const minutes = Math.floor(estimatedSeconds / 60);
                  const seconds = estimatedSeconds % 60;
                  return `Estimated time remaining: ${minutes}m ${seconds}s`;
                } else if (estimatedSeconds > 0) {
                  return `Estimated time remaining: ${estimatedSeconds}s`;
                }
                return null;
              })()}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}