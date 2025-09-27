'use client';

import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { DomainCard } from './domain-card';
import { AlertCircle, CheckCircle2, Loader2, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DomainResult {
  id: string;
  baseName: string;
  availableTlds: string[];
  unavailableTlds: string[];
  recommendedTld?: string;
  prices?: Record<string, number>;
  timestamp: number;
}

interface ResultsStreamProps {
  sessionId?: string;
  isStreaming: boolean;
  onExport?: (results: DomainResult[]) => void;
}

export function ResultsStream({ sessionId, isStreaming, onExport }: ResultsStreamProps) {
  const [results, setResults] = useState<DomainResult[]>([]);
  const [currentPhase, setCurrentPhase] = useState<'generating' | 'checking' | 'complete'>('generating');
  const [stats, setStats] = useState({
    generated: 0,
    checked: 0,
    available: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId || !isStreaming) return;

    // Create SSE connection
    const eventSource = new EventSource(`/api/generate?sessionId=${sessionId}`);
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        switch (data.type) {
          case 'phase':
            setCurrentPhase(data.phase);
            break;

          case 'suggestion':
            setStats(prev => ({ ...prev, generated: prev.generated + 1 }));
            break;

          case 'availability':
            const result: DomainResult = {
              id: data.id,
              baseName: data.baseName,
              availableTlds: data.availableTlds || [],
              unavailableTlds: data.unavailableTlds || [],
              recommendedTld: data.recommendedTld,
              prices: data.prices,
              timestamp: Date.now(),
            };

            setResults(prev => [...prev, result]);
            setStats(prev => ({
              ...prev,
              checked: prev.checked + 1,
              available: data.availableTlds?.length > 0 ? prev.available + 1 : prev.available,
            }));

            // Auto-scroll to bottom
            if (scrollAreaRef.current) {
              scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
            }
            break;

          case 'complete':
            setCurrentPhase('complete');
            eventSource.close();
            break;

          case 'error':
            setError(data.message);
            eventSource.close();
            break;
        }
      } catch (err) {
        console.error('Failed to parse SSE data:', err);
      }
    };

    eventSource.onerror = () => {
      setError('Connection lost. Please try again.');
      eventSource.close();
    };

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [sessionId, isStreaming]);

  const phaseInfo = {
    generating: {
      icon: <Zap className="h-4 w-4" />,
      text: 'Generating creative domain names...',
      color: 'text-blue-500',
    },
    checking: {
      icon: <Loader2 className="h-4 w-4 animate-spin" />,
      text: 'Checking availability...',
      color: 'text-yellow-500',
    },
    complete: {
      icon: <CheckCircle2 className="h-4 w-4" />,
      text: 'Search complete!',
      color: 'text-green-500',
    },
  };

  const phase = phaseInfo[currentPhase];

  return (
    <Card className="h-[600px] flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle>Results</CardTitle>
          <div className="flex items-center gap-4 text-sm">
            <div className={cn('flex items-center gap-1', phase.color)}>
              {phase.icon}
              <span>{phase.text}</span>
            </div>
            <div className="flex gap-2">
              <Badge variant="secondary">
                Generated: {stats.generated}
              </Badge>
              <Badge variant="secondary">
                Checked: {stats.checked}
              </Badge>
              <Badge variant="default">
                Available: {stats.available}
              </Badge>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-hidden p-0">
        {error ? (
          <div className="flex items-center justify-center h-full p-6">
            <div className="text-center space-y-2">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
          </div>
        ) : results.length === 0 && isStreaming ? (
          <div className="p-6 space-y-4">
            {[...Array(3)].map((_, i) => (
              <Card key={i} className="p-4">
                <div className="space-y-3">
                  <Skeleton className="h-5 w-32" />
                  <div className="flex gap-2">
                    {[...Array(4)].map((_, j) => (
                      <Skeleton key={j} className="h-6 w-16" />
                    ))}
                  </div>
                  <Skeleton className="h-4 w-full" />
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <ScrollArea className="h-full p-6" ref={scrollAreaRef}>
            <div className="space-y-4">
              {results.map((result) => (
                <DomainCard
                  key={result.id}
                  result={result}
                  onSelect={() => {
                    // Handle domain selection (e.g., register)
                    console.log('Selected domain:', result);
                  }}
                />
              ))}
            </div>
          </ScrollArea>
        )}

        {currentPhase === 'complete' && results.length === 0 && (
          <div className="flex items-center justify-center h-full p-6">
            <div className="text-center space-y-2">
              <AlertCircle className="h-12 w-12 text-yellow-500 mx-auto" />
              <p className="text-sm text-muted-foreground">
                No available domains found. Try adjusting your search criteria.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}