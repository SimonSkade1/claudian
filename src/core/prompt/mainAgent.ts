export interface SystemPromptSettings {
  mediaFolder?: string;
  customPrompt?: string;
  vaultPath?: string;
  userName?: string;
}

export interface SystemPromptBuildOptions {
  appendices?: string[];
  toolGuidanceProfile?: 'claudian' | 'provider-native';
}

// Local patch (prune-prompt): the verbose built-in sections (time/identity/
// principles, path tables, message-format walkthrough, Obsidian primer,
// selection examples, image how-to) are replaced by a few terse lines.
// Dropped material is stuff Claude already knows (Obsidian conventions) or
// derives; the load-bearing rules survive: relative vault paths, context-tag
// meanings, wikilink/file-embed output format, media folder,
// WebFetch-can't-fetch-images. Saves ~1.3k tokens per message.
// (The upstream Time Context section is dropped for both tool-guidance
// profiles; the date arrives via injected context anyway.)
function getPathRules(): string {
  return `Paths: vault files are relative to the vault root (\`notes/note.md\`; a leading slash or absolute path FAILS). Absolute paths only for external context directories granted this session.`;
}

function getUserContext(userName?: string): string {
  const trimmedUserName = userName?.trim();
  return trimmedUserName
    ? `## User Context\n\nYou are collaborating with **${trimmedUserName}**.`
    : '';
}

function getVaultContext(vaultPath?: string): string {
  const vaultInfo = vaultPath ? `\n\nVault absolute path: ${vaultPath}` : '';
  const pathRules = getPathRules();

  return `You are Claudian, working inside the user's Obsidian vault; cwd = vault root.${vaultInfo}

${pathRules}

User messages: query first, then optional context tags - \`<linked_note>\` (note this session is linked to; legacy messages may use \`<current_note>\`), \`<editor_selection>\`/\`<browser_selection>\` (selected text), \`@file\` mentions (Read them).

In responses, reference vault files as clickable wikilinks (\`[[folder/note.md]]\`, not plain paths); embed images in chat with \`![[image.png]]\`.`;
}

function getBaseSystemPrompt(
  vaultPath: string | undefined,
  userName: string | undefined,
): string {
  return [
    getUserContext(userName),
    getVaultContext(vaultPath),
  ].filter(Boolean).join('\n\n');
}

function getImageInstructions(mediaFolder: string): string {
  const folder = mediaFolder.trim();
  const mediaPath = folder ? `./${folder}` : '.';

  return `

Media folder: \`${mediaPath}\`. The Read tool also works on images - read a note's embedded images when relevant. WebFetch can't fetch images - curl them into the media folder, then Read.`;
}

function getAppendixSections(appendices?: string[]): string {
  if (!appendices || appendices.length === 0) {
    return '';
  }

  const sections = appendices
    .map((appendix) => appendix.trim())
    .filter(Boolean);

  if (sections.length === 0) {
    return '';
  }

  return `\n\n${sections.join('\n\n')}`;
}

export function buildSystemPrompt(
  settings: SystemPromptSettings = {},
  options: SystemPromptBuildOptions = {},
): string {
  const toolGuidanceProfile = options.toolGuidanceProfile ?? 'claudian';
  let prompt = getBaseSystemPrompt(
    settings.vaultPath,
    settings.userName,
  );

  if (toolGuidanceProfile === 'claudian') {
    prompt += getImageInstructions(settings.mediaFolder || '');
  }
  prompt += getAppendixSections(options.appendices);

  if (settings.customPrompt?.trim()) {
    prompt += `\n\n## Custom Instructions\n\n${settings.customPrompt.trim()}`;
  }

  return prompt;
}

export function computeSystemPromptKey(
  settings: SystemPromptSettings,
  options: SystemPromptBuildOptions = {},
): string {
  const appendixKey = (options.appendices || [])
    .map((appendix) => appendix.trim())
    .filter(Boolean)
    .join('||');

  const parts = [
    settings.mediaFolder || '',
    settings.customPrompt || '',
    settings.vaultPath || '',
    (settings.userName || '').trim(),
  ];

  if (appendixKey) {
    parts.push(appendixKey);
  }

  if (options.toolGuidanceProfile === 'provider-native') {
    parts.push(options.toolGuidanceProfile);
  }

  return parts.join('::');
}
