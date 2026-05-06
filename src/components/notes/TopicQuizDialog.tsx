// "Topic quiz" dialog — user enters a topic, we search their notes & uploaded
// sources only (no web), then generate an MCQ set anchored to the best-matched
// note. On success we navigate to that note with autostart=mcq so the new
// quiz appears in the Outputs panel.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Sparkles, BookOpen, FileText } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { invokeAI, AILimitError } from "@/lib/aiInvoke";
import { toast } from "sonner";

type Difficulty = "easy" | "medium" | "hard" | "exam";

type TopicQuizResult = {
  studySetId: string;
  noteId: string;
  noteTitle: string;
  questionCount: number;
  sourcesUsed: number;
  sources: { noteId: string; noteTitle: string; sourceTitle: string; kind: "note" | "source" }[];
};

export const TopicQuizDialog = ({
  open, onOpenChange,
}: { open: boolean; onOpenChange: (v: boolean) => void }) => {
  const navigate = useNavigate();
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState("8");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setTopic(""); setCount("8"); setDifficulty("medium");
  };

  const generate = async () => {
    const trimmed = topic.trim();
    if (trimmed.length < 2) {
      toast.error("Enter a topic");
      return;
    }
    setLoading(true);
    try {
      const data = await invokeAI<TopicQuizResult>("generate-topic-quiz", {
        body: { topic: trimmed, count: Number(count), difficulty },
        consumesTrial: true,
      });
      toast.success(
        `Quiz ready · ${data.questionCount} questions from ${data.sourcesUsed} of your sources`,
        { description: `Anchored to “${data.noteTitle}”` },
      );
      onOpenChange(false);
      reset();
      // Open the anchor note and auto-start the MCQ panel.
      navigate(`/notes?note=${data.noteId}&autostart=mcq`);
    } catch (err: unknown) {
      if (err instanceof AILimitError) return; // upgrade modal already shown
      const msg = err instanceof Error ? err.message : "Failed to generate";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!loading) onOpenChange(v); }}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> Topic quiz
          </DialogTitle>
          <DialogDescription>
            Enter a topic and we'll build a quiz from your notes and uploaded materials only —
            nothing is fetched from the web.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="topic-quiz-input" className="text-xs">Topic</Label>
            <Input
              id="topic-quiz-input"
              autoFocus
              placeholder="e.g. Krebs cycle, Roman Republic, derivatives"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !loading) void generate(); }}
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Questions</Label>
              <Select value={count} onValueChange={setCount} disabled={loading}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[5, 8, 10, 12].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Difficulty</Label>
              <Select value={difficulty} onValueChange={(v) => setDifficulty(v as Difficulty)} disabled={loading}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                  <SelectItem value="exam">Exam-style</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground flex gap-2">
            <BookOpen className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <p>
              We search across your notes and any attached materials
              (<FileText className="h-3 w-3 inline -mt-0.5" /> PDFs, links, transcripts).
              If nothing matches, we'll let you know — try uploading more material first.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
          <Button onClick={generate} disabled={loading || topic.trim().length < 2} className="rounded-full gap-1.5">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {loading ? "Building…" : "Generate quiz"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
