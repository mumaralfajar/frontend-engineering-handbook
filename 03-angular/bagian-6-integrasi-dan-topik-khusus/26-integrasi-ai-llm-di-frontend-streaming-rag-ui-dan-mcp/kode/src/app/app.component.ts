// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AiAssistantService } from './core/ai-assistant.service';

@Component({
  selector: 'fc-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Asisten CS · RAG &amp; Human-in-the-Loop</h1>
      <p data-testid="status">{{ assistant.status() }}</p>
      <article data-testid="answer">{{ assistant.sanitizeLlmHtml(assistant.answer()) }}</article>
      <ul>
        @for (cite of assistant.citations(); track cite.docId) {
          <li>{{ cite.docId }} — {{ cite.title }} ({{ cite.section }})</li>
        }
      </ul>
    </main>
  `,
})
export class AppComponent {
  readonly assistant = inject(AiAssistantService);
}
