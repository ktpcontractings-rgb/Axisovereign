import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Crown, Shield, Users, GitBranch } from "lucide-react";
import {
  getMentionTargets,
  getActiveMentionContext,
  filterMentionTargets,
  type MentionAgentDirectoryEntry,
  type MentionTarget,
} from "@shared/originalMentions";

interface MentionAutocompleteProps {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  cursorPosition: number;
  agentDefinitions: MentionAgentDirectoryEntry[];
}

const ICON_MAP: Record<string, React.ReactNode> = {
  sigma: <Crown className="h-3 w-3" />,
  archimedes: <Shield className="h-3 w-3" />,
  "lattice-engineer": <GitBranch className="h-3 w-3" />,
};

export function MentionAutocomplete({
  inputRef,
  value,
  onChange,
  cursorPosition,
  agentDefinitions,
}: MentionAutocompleteProps) {
  const targets = useMemo<MentionTarget[]>(() => getMentionTargets(agentDefinitions), [agentDefinitions]);
  const [filtered, setFiltered] = useState<MentionTarget[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Check if we're in an @-mention context
  useEffect(() => {
    const partial = getActiveMentionContext(value, cursorPosition);
    if (partial !== null) {
      const results = filterMentionTargets(partial, targets);
      setFiltered(results);
      setIsOpen(results.length > 0);
      setSelectedIndex(0);
    } else {
      setIsOpen(false);
    }
  }, [value, cursorPosition, targets]);

  // Insert the selected mention
  const insertMention = useCallback(
    (target: MentionTarget) => {
      const partial = getActiveMentionContext(value, cursorPosition);
      if (partial === null) return;

      // Find the @ position
      const beforeCursor = value.slice(0, cursorPosition);
      const atIndex = beforeCursor.lastIndexOf("@");
      if (atIndex === -1) return;

      // Replace @partial with @Label
      const before = value.slice(0, atIndex);
      const after = value.slice(cursorPosition);
      const newValue = `${before}@${target.label} ${after}`;
      onChange(newValue);
      setIsOpen(false);

      // Refocus input
      setTimeout(() => {
        const el = inputRef.current;
        if (el) {
          const newPos = atIndex + target.label.length + 2; // +2 for @ and space
          el.focus();
          el.setSelectionRange(newPos, newPos);
        }
      }, 0);
    },
    [value, cursorPosition, onChange, inputRef]
  );

  // Handle keyboard navigation in dropdown
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Tab" || e.key === "Enter") {
        if (filtered[selectedIndex]) {
          e.preventDefault();
          e.stopPropagation();
          insertMention(filtered[selectedIndex]);
        }
      } else if (e.key === "Escape") {
        setIsOpen(false);
      }
    },
    [isOpen, filtered, selectedIndex, insertMention]
  );

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => el.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [inputRef, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div
      ref={dropdownRef}
      className="absolute bottom-full mb-1 left-0 w-80 max-h-64 overflow-y-auto rounded-lg border border-border/50 bg-card shadow-xl z-50 animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      <div className="px-3 py-2 border-b border-border/30">
        <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider">
          Mention an agent or @Solicitor for the legal collective
        </p>
      </div>
      <div className="py-1">
        {filtered.map((target, i) => (
          <button
            key={target.label}
            onClick={() => insertMention(target)}
            className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
              i === selectedIndex
                ? "bg-primary/10"
                : "hover:bg-card/80"
            }`}
          >
            <div
              className="h-6 w-6 rounded flex items-center justify-center text-[10px] font-bold shrink-0"
              style={{
                backgroundColor: `${target.color}15`,
                color: target.color,
                border: `1px solid ${target.color}30`,
              }}
            >
              {target.type === "collective" ? (
                <Users className="h-3 w-3" />
              ) : target.slug && ICON_MAP[target.slug] ? (
                ICON_MAP[target.slug]
              ) : (
                target.label.charAt(0)
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold" style={{ color: target.color }}>
                  @{target.label}
                </span>
                {target.type === "collective" && (
                  <Badge
                    variant="outline"
                    className="text-[7px] font-mono py-0 h-3.5"
                    style={{ borderColor: `${target.color}30`, color: target.color }}
                  >
                    COLLECTIVE
                  </Badge>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground/60 truncate">{target.description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
