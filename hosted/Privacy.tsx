export const Privacy = () => (
  <details className="privacy">
    <summary>What happens to your words</summary>
    <div className="fold-body">
      <p><b>Speech:</b> your browser turns it into text. Some browsers, Chrome included, may send the audio to their maker to do that. This app never records or saves audio.</p>
      <p><b>Answers:</b> the text goes to Anthropic’s Claude API to be graded. It is saved to your account so you can see your progress.</p>
      <p><b>Who can see it:</b> other people using the app cannot. Whoever runs it can reach the database, so leave out secrets and names from work.</p>
      <p><b>Deleting:</b> you can remove single rounds, or your whole account, whenever you like. Your email stays on the invite list until whoever runs the app removes it.</p>
    </div>
  </details>
);
