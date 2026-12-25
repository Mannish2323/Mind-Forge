// Local test-only wrapper. Remove before creating the approved Git patch.
import { AppShell } from '@/components/studio/app-shell';
import { StudyDashboard } from '@/components/studio/study-dashboard';
import { PageHeading, SectionHeading } from '@/components/studio/ui';
import { ModuleGrid } from '@/components/learning/module-grid';
import { ReviewBoard } from '@/components/learning/review-board';
import { PracticeDeck } from '@/components/learning/practice-deck';
import { WritingPad } from '@/components/learning/writing-pad';
import { ProfilePanel } from '@/components/studio/profile-panel';
export default async function Fixture({params}:{params:Promise<{screen:string}>}){
 const {screen}=await params;
 return <AppShell user={{id:'10000000-1111-4111-8111-111111111111',displayName:'Learner',email:'learner@example.test',emailVerified:true}}>
 {screen==='dashboard'?<StudyDashboard/>:screen==='review'?<><PageHeading eyebrow="復習 · SPACED REPETITION" title="Review notebook" description="Recall the meaning, reveal the answer, then rate how well you remembered it. Review results are saved only after the server confirms."/><ReviewBoard/></>:screen==='practice'?<><PageHeading eyebrow="かな · STARTER PRACTICE" title="Kana notebook" description="Read the character and practice writing it with your finger or pen."/><PracticeDeck module="kana"/><WritingPad/></>:screen==='profile'?<ProfilePanel/>:<><PageHeading eyebrow="学ぶ · LEARNING PATH" title="Your learning shelf" description="Practice useful Japanese and return to your account review queue."/><SectionHeading title="Choose your next page" description="Starter lessons are clearly separated from synced account reviews."/><ModuleGrid/></>}
 </AppShell>
}
