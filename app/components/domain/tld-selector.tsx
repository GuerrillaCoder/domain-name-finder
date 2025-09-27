'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, Globe, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TldSelectorProps {
  selectedTlds: string[];
  onTldChange: (tlds: string[]) => void;
  isDisabled?: boolean;
}

// Popular TLDs with categories
const TLD_CATEGORIES = {
  popular: ['com', 'net', 'org', 'io', 'co'],
  tech: ['dev', 'app', 'tech', 'ai', 'cloud'],
  business: ['biz', 'store', 'shop', 'online', 'pro'],
  creative: ['design', 'art', 'studio', 'media', 'digital'],
  geo: ['us', 'uk', 'eu', 'nyc', 'london'],
  new: ['xyz', 'club', 'site', 'website', 'blog'],
};

const ALL_TLDS = Object.values(TLD_CATEGORIES).flat();

export function TldSelector({ selectedTlds, onTldChange, isDisabled = false }: TldSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [customTld, setCustomTld] = useState('');

  const filteredTlds = ALL_TLDS.filter(tld =>
    tld.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleTld = (tld: string) => {
    if (isDisabled) return;

    if (selectedTlds.includes(tld)) {
      onTldChange(selectedTlds.filter(t => t !== tld));
    } else {
      onTldChange([...selectedTlds, tld]);
    }
  };

  const selectAll = () => {
    if (!isDisabled) {
      onTldChange(ALL_TLDS);
    }
  };

  const clearAll = () => {
    if (!isDisabled) {
      onTldChange([]);
    }
  };

  const selectCategory = (category: keyof typeof TLD_CATEGORIES) => {
    if (isDisabled) return;

    const categoryTlds = TLD_CATEGORIES[category];
    const newSelection = new Set([...selectedTlds, ...categoryTlds]);
    onTldChange(Array.from(newSelection));
  };

  const addCustomTld = () => {
    if (isDisabled || !customTld) return;

    const tld = customTld.toLowerCase().replace(/^\./, '');
    if (tld && !selectedTlds.includes(tld)) {
      onTldChange([...selectedTlds, tld]);
      setCustomTld('');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          Select Domain Extensions
        </CardTitle>
        <CardDescription>
          Choose the TLDs (top-level domains) you want to check for availability
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={selectAll}
            disabled={isDisabled}
          >
            Select All
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={clearAll}
            disabled={isDisabled}
          >
            Clear All
          </Button>
          {Object.keys(TLD_CATEGORIES).map((category) => (
            <Button
              key={category}
              size="sm"
              variant="outline"
              onClick={() => selectCategory(category as keyof typeof TLD_CATEGORIES)}
              disabled={isDisabled}
              className="capitalize"
            >
              {category}
            </Button>
          ))}
        </div>

        <div className="space-y-2">
          <Label htmlFor="tld-search">Search TLDs</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="tld-search"
              type="text"
              placeholder="Search extensions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={isDisabled}
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Available TLDs ({filteredTlds.length})</Label>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 max-h-64 overflow-y-auto p-2 border rounded-md">
            {filteredTlds.map((tld) => {
              const isSelected = selectedTlds.includes(tld);
              return (
                <button
                  key={tld}
                  type="button"
                  onClick={() => toggleTld(tld)}
                  disabled={isDisabled}
                  className={cn(
                    'flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors',
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/80',
                    isDisabled && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  .{tld}
                  {isSelected && <Check className="h-3 w-3 ml-1" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="custom-tld">Add Custom TLD</Label>
          <div className="flex gap-2">
            <Input
              id="custom-tld"
              type="text"
              placeholder="Enter custom TLD (e.g., guru)"
              value={customTld}
              onChange={(e) => setCustomTld(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomTld();
                }
              }}
              disabled={isDisabled}
            />
            <Button
              type="button"
              onClick={addCustomTld}
              disabled={isDisabled || !customTld}
            >
              Add
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Selected ({selectedTlds.length})</Label>
          {selectedTlds.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {selectedTlds.map((tld) => (
                <Badge
                  key={tld}
                  variant="secondary"
                  className="pl-2 pr-1 py-1"
                >
                  .{tld}
                  <button
                    type="button"
                    onClick={() => toggleTld(tld)}
                    disabled={isDisabled}
                    className="ml-1 rounded-full p-0.5 hover:bg-muted"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No TLDs selected</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}