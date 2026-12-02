"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sparkles, Plus, X } from "lucide-react";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function SkillsCard() {
  const [skills, setSkills] = useState([]);
  const [skillName, setSkillName] = useState("");
  const [level, setLevel] = useState(3);
  const [saving, setSaving] = useState(false);

  async function loadSkills() {
    try {
      const { data } = await api.get("/skills/me");
      setSkills(data);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    loadSkills();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    if (!skillName.trim()) return;
    setSaving(true);
    try {
      await api.post("/skills/user", { skillName: skillName.trim(), level: Number(level) });
      setSkillName("");
      toast.success("Skill saved");
      await loadSkills();
    } catch {
      toast.error("Failed to save skill");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(skillId) {
    try {
      await api.delete(`/skills/user/${skillId}`);
      setSkills((prev) => prev.filter((s) => s.skillId !== skillId));
    } catch {
      toast.error("Failed to remove skill");
    }
  }

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-emerald-400" />
        <h2 className="font-semibold text-white">My Skills</h2>
      </div>

      <form onSubmit={handleAdd} className="mb-4 flex flex-wrap gap-2">
        <Input
          placeholder="Add skill (e.g. React, Prisma, UI/UX)"
          value={skillName}
          onChange={(e) => setSkillName(e.target.value)}
          className="min-w-[180px] flex-1"
        />
        <select
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
          className="h-9 rounded-md border border-white/10 bg-[#0c1018] px-2.5 text-xs text-white"
        >
          {[1, 2, 3, 4, 5].map((l) => (
            <option key={l} value={l}>
              Level {l}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" disabled={saving} className="bg-emerald-600 hover:bg-emerald-500">
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add
        </Button>
      </form>

      {skills.length === 0 ? (
        <p className="text-xs text-muted-foreground">No skills added yet. Add skills for skill-based auto-assignment.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {skills.map((us) => (
            <Badge
              key={us.id}
              variant="outline"
              className="flex items-center gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
            >
              <span>
                {us.skill.name} · L{us.level}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(us.skillId)}
                className="rounded-full p-0.5 hover:bg-white/10"
                aria-label={`Remove ${us.skill.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
