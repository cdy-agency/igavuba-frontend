'use client';

import Link from 'next/link';
import { Eye, MoreHorizontal, Pencil, Trash2, Users, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

type SecondaryAction = { label: string; icon: LucideIcon } & ({ href: string; onSelect?: never } | { href?: never; onSelect: () => void });

export function TableRowActions({
  editHref,
  onEdit,
  onDelete,
  submissionsHref,
  previewHref,
  secondary = [],
}: {
  editHref?: string | null;
  onEdit?: () => void;
  onDelete?: () => void;
  /** Primary grading/review entry (shown as its own icon, not hidden in the menu). */
  submissionsHref?: string | null;
  /** Public catalog course page (opens in a new tab). */
  previewHref?: string | null;
  secondary?: SecondaryAction[];
}) {
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex items-center justify-end gap-1">
        {editHref || onEdit ? (
          <Tooltip>
            <TooltipTrigger asChild>
              {editHref ? (
                <Button asChild variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-blue-50 hover:text-blue-700">
                  <Link href={editHref} aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                </Button>
              ) : (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-blue-50 hover:text-blue-700" aria-label="Edit" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
              )}
            </TooltipTrigger>
            <TooltipContent>Edit</TooltipContent>
          </Tooltip>
        ) : null}
        {onDelete ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-red-50 hover:text-red-700" aria-label="Delete" onClick={onDelete}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete</TooltipContent>
          </Tooltip>
        ) : null}
        {submissionsHref ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:bg-violet-50 hover:text-violet-700"
              >
                <Link href={submissionsHref} aria-label="Submissions">
                  <Users className="h-4 w-4" />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Submissions</TooltipContent>
          </Tooltip>
        ) : null}
        {previewHref ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:bg-sky-50 hover:text-sky-700"
              >
                <Link
                  href={previewHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Course preview"
                  onClick={(event) => event.stopPropagation()}
                >
                  <Eye className="h-4 w-4" />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Course preview</TooltipContent>
          </Tooltip>
        ) : null}
        {secondary.length ? (
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label="More actions">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>More actions</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-44">
              {secondary.map(({ label, href, onSelect, icon: Icon }) => (
                href ? <DropdownMenuItem key={label} asChild>
                  <Link href={href} className="flex cursor-pointer items-center gap-2"><Icon className="h-4 w-4" />{label}</Link>
                </DropdownMenuItem> : <DropdownMenuItem key={label} onSelect={onSelect} className="cursor-pointer gap-2"><Icon className="h-4 w-4" />{label}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
