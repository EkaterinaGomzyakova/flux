import { topicIcons, topics } from "./shared";
import { Icon } from "./icons";

export function TopicChips({ selected, onChange }: {
  selected: string[];
  onChange: (value: string[]) => void;
}) {
  return <div className="topic-chips">
    {topics.map((topic, index) => {
      const checked = selected.includes(topic);
      return <label className="interest-chip" key={topic}>
        <input type="checkbox" name="topics" value={topic} checked={checked}
          disabled={!checked && selected.length >= 3}
          onChange={() => onChange(checked ? selected.filter(t => t !== topic) : [...selected, topic])} />
        <span className="interest-chip-content"><Icon name={topicIcons[index]} size={16} />{topic}</span>
      </label>;
    })}
  </div>;
}
