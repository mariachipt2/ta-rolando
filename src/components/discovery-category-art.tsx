import { useId } from "react";
import { CategoryIcon } from "./category-icon";

export function DiscoveryCategoryArt({ icon }: { icon: string }) {
  const id = useId().replaceAll(":", "");
  return (
    <span className={"discovery-category-art art-" + icon} aria-hidden="true">
      <svg className="category-orbit" viewBox="0 0 100 80" fill="none">
        <defs>
          <linearGradient
            id={id}
            x1="15"
            y1="10"
            x2="90"
            y2="75"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="currentColor" stopOpacity=".6" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <rect
          x="22"
          y="11"
          width="58"
          height="58"
          rx="19"
          transform="rotate(-13 50 40)"
          fill={"url(#" + id + ")"}
        />
        <ellipse
          cx="50"
          cy="42"
          rx="43"
          ry="25"
          transform="rotate(-22 50 42)"
          stroke="currentColor"
          strokeOpacity=".45"
          strokeDasharray="5 6"
        />
        <path d="m81 10 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="currentColor" />
        <circle cx="15" cy="61" r="3" fill="currentColor" opacity=".8" />
      </svg>
      <span className="category-art-symbol">
        <CategoryIcon name={icon} />
      </span>
    </span>
  );
}
