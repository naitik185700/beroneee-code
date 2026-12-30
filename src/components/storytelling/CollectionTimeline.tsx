import { StoryChapter, type StoryChapterData } from '@/components/storytelling/StoryChapter';
import { StoryNavigation } from '@/components/storytelling/StoryNavigation';

export function CollectionTimeline({ chapters }: { chapters: StoryChapterData[] }) {
  if (chapters.length === 0) return null;

  return (
    <div>
      <StoryNavigation
        chapters={chapters.map((c) => ({
          id: c.id,
          chapterNumber: c.chapterNumber,
          title: c.title,
        }))}
      />
      {chapters.map((chapter, idx) => (
        <StoryChapter key={chapter.id} chapter={chapter} dark={idx % 2 === 1} />
      ))}
    </div>
  );
}
