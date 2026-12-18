import { useEffect, useState, type FormEvent } from 'react';
import RecordLink from '../../components/RecordLink';
import type { District } from '../../types/schema';
import type { MapQuizState } from '../engagement/map-quiz';
import type { ArchiveSelection } from '../archive/selection';

interface Props {
  quiz: MapQuizState;
  districts: District[];
  onAnswer: (districtId: string) => void;
  onNext: () => void;
  onOpen: (selection: ArchiveSelection) => void;
}

export default function MapQuizCard({ quiz, districts, onAnswer, onNext, onOpen }: Props) {
  const [choice, setChoice] = useState('');
  useEffect(() => setChoice(''), [quiz.question.districtId]);

  const answered = quiz.chosenId !== undefined;
  const correct = quiz.chosenId === quiz.question.districtId;
  const answerDistrict = districts.find((district) => district.id === quiz.question.districtId);
  const choices = districts
    .filter((district) => district.id !== 'capitol')
    .sort((a, b) => Number(a.id) - Number(b.id));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (choice) onAnswer(choice);
  };

  return <section className="map-quiz-card" aria-labelledby="map-quiz-heading">
    <div className="map-quiz-topline"><span>Map quiz</span></div>
    <h2 id="map-quiz-heading">{quiz.question.prompt}</h2>
    {!answered && <p className="map-quiz-instruction">Choose the district on the map, or answer here.</p>}
    {!answered && <form className="map-quiz-form" onSubmit={submit}>
      <label>
        <span className="sr-only">Choose a district</span>
        <select value={choice} onChange={(event) => setChoice(event.target.value)}>
          <option value="">Choose a district</option>
          {choices.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
        </select>
      </label>
      <button type="submit" disabled={!choice}>Answer</button>
    </form>}
    {answered && <div className={`map-quiz-result${correct ? ' correct' : ''}`} role="status">
      <p><strong>{correct ? 'Correct.' : 'Not quite.'}</strong> {quiz.question.fact}</p>
      {answerDistrict && <RecordLink selection={{ type: 'district', id: answerDistrict.id }} onOpen={onOpen}>Open {answerDistrict.name}</RecordLink>}
    </div>}
    {answered && <div className="map-quiz-actions">
      <button type="button" onClick={onNext}>Next question</button>
    </div>}
    <p className="map-quiz-note">Practice only; not counted in your archive passport.</p>
  </section>;
}
