'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Search, Sparkles } from 'lucide-react';

const searchFormSchema = z.object({
  description: z
    .string()
    .min(10, 'Description must be at least 10 characters')
    .max(500, 'Description must be less than 500 characters'),
  targetCount: z
    .number()
    .min(5, 'Must find at least 5 domains')
    .max(100, 'Cannot exceed 100 domains'),
  keywords: z.string().optional(),
});

type SearchFormData = z.infer<typeof searchFormSchema>;

interface DomainSearchFormProps {
  onSubmit: (data: SearchFormData & { selectedTlds: string[] }) => Promise<void>;
  isLoading?: boolean;
  selectedTlds: string[];
}

export function DomainSearchForm({
  onSubmit,
  isLoading = false,
  selectedTlds
}: DomainSearchFormProps) {
  const [targetCountValue, setTargetCountValue] = useState('20');

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<SearchFormData>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: {
      description: '',
      targetCount: 20,
      keywords: '',
    },
  });

  const description = watch('description');
  const characterCount = description?.length || 0;

  const onFormSubmit = async (data: SearchFormData) => {
    await onSubmit({
      ...data,
      selectedTlds,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Domain Name Generator
        </CardTitle>
        <CardDescription>
          Describe your business or project, and we'll generate creative domain name suggestions
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="description">
              Business Description <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="description"
              placeholder="E.g., An online marketplace for handmade crafts and vintage items..."
              className="min-h-[120px] resize-none"
              {...register('description')}
              disabled={isLoading}
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span className={characterCount < 10 ? 'text-red-500' : ''}>
                {characterCount}/500 characters
              </span>
              {errors.description && (
                <span className="text-red-500">{errors.description.message}</span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="keywords">
              Keywords (optional)
            </Label>
            <Input
              id="keywords"
              type="text"
              placeholder="Enter comma-separated keywords (e.g., craft, vintage, marketplace)"
              {...register('keywords')}
              disabled={isLoading}
            />
            <p className="text-sm text-muted-foreground">
              Additional keywords to influence domain generation
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="targetCount">
              Number of Domains to Find
            </Label>
            <div className="flex items-center gap-4">
              <Input
                id="targetCount"
                type="range"
                min="5"
                max="100"
                step="5"
                value={targetCountValue}
                {...register('targetCount', {
                  valueAsNumber: true,
                  onChange: (e) => setTargetCountValue(e.target.value),
                })}
                disabled={isLoading}
                className="flex-1"
              />
              <div className="w-16 text-center font-semibold">
                {targetCountValue}
              </div>
            </div>
            {errors.targetCount && (
              <p className="text-sm text-red-500">{errors.targetCount.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Selected TLDs</Label>
            <div className="p-3 bg-muted rounded-md">
              {selectedTlds.length > 0 ? (
                <p className="text-sm">
                  {selectedTlds.length} TLD{selectedTlds.length !== 1 ? 's' : ''} selected: {selectedTlds.join(', ')}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No TLDs selected. Please select at least one TLD.
                </p>
              )}
            </div>
          </div>

          <Button
            type="submit"
            disabled={isLoading || selectedTlds.length === 0}
            className="w-full"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Domain Names...
              </>
            ) : (
              <>
                <Search className="mr-2 h-4 w-4" />
                Generate Domain Names
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}