'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DomainSearchForm } from '@/app/components/domain/search-form';
import { TldSelector } from '@/app/components/domain/tld-selector';
import { ResultsStream } from '@/app/components/domain/results-stream';
import { ProgressBar } from '@/app/components/domain/progress-bar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Download, Save, Home } from 'lucide-react';
import Link from 'next/link';

export default function DashboardSearchPage() {
  const router = useRouter();
  const [selectedTlds, setSelectedTlds] = useState<string[]>(['com', 'net', 'org']);
  const [isSearching, setIsSearching] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchData, setSearchData] = useState<{
    targetCount: number;
    currentCount: number;
    phase: 'idle' | 'generating' | 'checking' | 'complete';
    suggestionsGenerated: number;
    domainsChecked: number;
  }>({
    targetCount: 0,
    currentCount: 0,
    phase: 'idle',
    suggestionsGenerated: 0,
    domainsChecked: 0,
  });

  const handleSearch = useCallback(async (formData: {
    description: string;
    targetCount: number;
    keywords?: string;
    selectedTlds: string[];
  }) => {
    try {
      setIsSearching(true);
      setError(null); // Clear any previous errors
      setSearchData(prev => ({
        ...prev,
        targetCount: formData.targetCount,
        currentCount: 0,
        phase: 'generating',
        suggestionsGenerated: 0,
        domainsChecked: 0,
      }));

      // Create a new session
      const sessionResponse = await fetch('/api/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: formData.description,
          targetTlds: formData.selectedTlds, // API expects targetTlds, not selectedTlds
          targetCount: formData.targetCount,
        }),
      });

      if (!sessionResponse.ok) {
        const errorData = await sessionResponse.json();
        throw new Error(errorData.error || 'Failed to create session');
      }

      const { sessionId: newSessionId } = await sessionResponse.json();
      setSessionId(newSessionId);

      // Start the generation and checking process
      const eventSource = new EventSource(`/api/generate?sessionId=${newSessionId}`);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          switch (data.type) {
            case 'phase':
              setSearchData(prev => ({ ...prev, phase: data.phase }));
              break;

            case 'suggestion':
              setSearchData(prev => ({
                ...prev,
                suggestionsGenerated: prev.suggestionsGenerated + 1,
              }));
              break;

            case 'availability':
              if (data.availableTlds?.length > 0) {
                setSearchData(prev => ({
                  ...prev,
                  currentCount: data.foundCount || prev.currentCount + 1,
                  domainsChecked: prev.domainsChecked + 1,
                }));
              } else {
                setSearchData(prev => ({
                  ...prev,
                  domainsChecked: prev.domainsChecked + 1,
                }));
              }
              break;

            case 'status':
              console.log('Status update:', data.message);
              break;

            case 'warning':
              console.warn('Warning:', data.message);
              setError(data.message);
              break;

            case 'complete':
              setSearchData(prev => ({ ...prev, phase: 'complete' }));
              setIsSearching(false);
              console.log(`Search complete: Found ${data.foundCount} domains from ${data.totalGenerated} generated in ${data.generationRounds} rounds`);
              eventSource.close();
              break;

            case 'error':
              console.error('Search error:', data.message);
              setError(data.message);
              setIsSearching(false);
              eventSource.close();
              break;
          }
        } catch (err) {
          console.error('Failed to parse SSE data:', err);
        }
      };

      eventSource.onerror = () => {
        console.error('EventSource error');
        setIsSearching(false);
        eventSource.close();
      };

    } catch (error) {
      console.error('Search error:', error);
      setError(error instanceof Error ? error.message : 'An unexpected error occurred');
      setIsSearching(false);
    }
  }, []);

  const handleExport = useCallback(async (format: 'csv' | 'json' | 'clipboard') => {
    if (!sessionId) return;

    try {
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          format,
        }),
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      if (format === 'clipboard') {
        const { data } = await response.json();
        await navigator.clipboard.writeText(data);
        alert('Results copied to clipboard!');
      } else {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `domains-${sessionId}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export results');
    }
  }, [sessionId]);

  const handleSaveSession = useCallback(async () => {
    if (!sessionId) return;

    try {
      // Session is already saved, just navigate to history
      router.push('/dashboard/history');
    } catch (error) {
      console.error('Save error:', error);
    }
  }, [sessionId, router]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">Domain Search</h1>
        </div>

        {sessionId && searchData.phase === 'complete' && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => handleExport('csv')}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => handleExport('json')}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </Button>
            <Button
              variant="outline"
              onClick={() => handleExport('clipboard')}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              Copy to Clipboard
            </Button>
            <Button
              onClick={handleSaveSession}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              Save Session
            </Button>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mb-8 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-800">Error: {error}</p>
        </div>
      )}

      {/* Progress Bar */}
      {(isSearching || searchData.phase === 'complete') && (
        <div className="mb-8">
          <ProgressBar
            targetCount={searchData.targetCount}
            currentCount={searchData.currentCount}
            phase={searchData.phase}
            suggestionsGenerated={searchData.suggestionsGenerated}
            domainsChecked={searchData.domainsChecked}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Search form and TLD selector */}
        <div className="lg:col-span-1 space-y-6">
          <DomainSearchForm
            onSubmit={handleSearch}
            isLoading={isSearching}
            selectedTlds={selectedTlds}
          />

          <TldSelector
            selectedTlds={selectedTlds}
            onTldChange={setSelectedTlds}
            isDisabled={isSearching}
          />
        </div>

        {/* Right column: Results */}
        <div className="lg:col-span-2">
          {sessionId ? (
            <ResultsStream
              sessionId={sessionId}
              isStreaming={isSearching}
              onExport={(results) => {
                console.log('Export results:', results);
              }}
            />
          ) : (
            <Card className="h-[600px]">
              <CardContent className="flex items-center justify-center h-full p-6">
                <div className="text-center space-y-4">
                  <div className="text-6xl">🔍</div>
                  <h3 className="text-xl font-semibold">Ready to Search</h3>
                  <p className="text-muted-foreground max-w-md">
                    Describe your business or project, select your preferred domain extensions,
                    and we'll find available domain names for you.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}