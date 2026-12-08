"use client";
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

export function EventDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false),
    id = useId();
  const long = text.length > 600 || text.split("\n").length > 8;
  return (
    <div className="event-description">
      <p
        id={id}
        className={"description" + (long && !expanded ? " is-collapsed" : "")}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          className="text-link description-toggle"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Ler menos" : "Ler mais"}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
