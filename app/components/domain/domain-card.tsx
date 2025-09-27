'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  XCircle,
  DollarSign,
  ExternalLink,
  Star,
  Copy,
  ShoppingCart
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DomainResult } from './results-stream';

interface DomainCardProps {
  result: DomainResult;
  onSelect?: () => void;
  onCopy?: () => void;
  className?: string;
}

export function DomainCard({
  result,
  onSelect,
  onCopy,
  className
}: DomainCardProps) {
  const totalTlds = result.availableTlds.length + result.unavailableTlds.length;
  const availabilityPercentage = totalTlds > 0
    ? Math.round((result.availableTlds.length / totalTlds) * 100)
    : 0;

  const handleCopy = () => {
    const domains = result.availableTlds.map(tld => `${result.baseName}.${tld}`).join('\n');
    navigator.clipboard.writeText(domains);
    onCopy?.();
  };

  const getLowestPrice = () => {
    if (!result.prices || Object.keys(result.prices).length === 0) return null;
    const prices = Object.values(result.prices);
    return Math.min(...prices);
  };

  const lowestPrice = getLowestPrice();

  return (
    <Card className={cn('transition-all hover:shadow-lg', className)}>
      <CardContent className="p-6">
        <div className="space-y-4">
          {/* Header with domain name and recommended badge */}
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h3 className="text-xl font-semibold flex items-center gap-2">
                {result.baseName}
                {result.recommendedTld && (
                  <Badge variant="default" className="gap-1">
                    <Star className="h-3 w-3" />
                    .{result.recommendedTld}
                  </Badge>
                )}
              </h3>
              <p className="text-sm text-muted-foreground">
                {availabilityPercentage}% available ({result.availableTlds.length} of {totalTlds} TLDs)
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopy}
                className="gap-1"
              >
                <Copy className="h-3 w-3" />
                Copy
              </Button>
              {onSelect && (
                <Button
                  size="sm"
                  onClick={onSelect}
                  className="gap-1"
                >
                  <ShoppingCart className="h-3 w-3" />
                  Select
                </Button>
              )}
            </div>
          </div>

          {/* Available TLDs */}
          {result.availableTlds.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-green-600">
                <CheckCircle2 className="h-4 w-4" />
                Available Extensions
              </div>
              <div className="flex flex-wrap gap-2">
                {result.availableTlds.map(tld => {
                  const price = result.prices?.[tld];
                  return (
                    <Badge
                      key={tld}
                      variant="outline"
                      className="gap-1 border-green-200 bg-green-50 text-green-700"
                    >
                      .{tld}
                      {price && (
                        <span className="ml-1 text-xs opacity-70">
                          ${price}
                        </span>
                      )}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          {/* Unavailable TLDs */}
          {result.unavailableTlds.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-red-600">
                <XCircle className="h-4 w-4" />
                Unavailable Extensions
              </div>
              <div className="flex flex-wrap gap-2">
                {result.unavailableTlds.map(tld => (
                  <Badge
                    key={tld}
                    variant="outline"
                    className="border-red-200 bg-red-50 text-red-700"
                  >
                    .{tld}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Footer with price and actions */}
          {lowestPrice && (
            <div className="pt-3 border-t">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-sm">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <span>Starting from</span>
                  <span className="font-semibold">${lowestPrice}/year</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1 text-xs"
                  onClick={() => {
                    // Open registrar in new tab
                    window.open(`https://www.namecheap.com/domains/registration/results/?domain=${result.baseName}`, '_blank');
                  }}
                >
                  <ExternalLink className="h-3 w-3" />
                  Check Registrar
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}