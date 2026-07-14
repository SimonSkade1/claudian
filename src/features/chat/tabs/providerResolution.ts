import {
  normalizeProviderModelSelection,
  resolveConversationModel,
} from '../../../core/providers/conversationModel';
import { getEnabledProviderForModel } from '../../../core/providers/modelRouting';
import type { ProviderId } from '../../../core/providers/types';
import type { Conversation } from '../../../core/types';
import type { FeatureHost } from '../../FeatureHost';
import type { TabProviderContext } from './types';

function getStoredConversationProviderId(
  tab: TabProviderContext,
  plugin: FeatureHost,
): ProviderId {
  if (tab.conversationId) {
    const conversation = plugin.getConversationSync(tab.conversationId);
    if (conversation?.providerId) {
      return conversation.providerId;
    }
  }

  if (tab.lifecycleState === 'blank' && tab.draftModel) {
    return getEnabledProviderForModel(
      tab.draftModel,
      plugin.settings,
    );
  }

  return tab.service?.providerId ?? tab.providerId;
}

export function getTabProviderId(
  tab: TabProviderContext,
  plugin: FeatureHost,
  conversation?: Conversation | null,
): ProviderId {
  return conversation?.providerId ?? getStoredConversationProviderId(tab, plugin);
}

function getTabConversation(
  tab: TabProviderContext,
  plugin: FeatureHost,
): Conversation | null {
  return tab.conversationId ? plugin.getConversationSync(tab.conversationId) : null;
}

/**
 * Resolves the model a tab is currently using: the draft model for blank tabs,
 * the conversation's resolved model for bound tabs, otherwise the runtime's
 * auxiliary model. Returns null when no model can be determined.
 */
export function getTabSelectedModel(
  tab: TabProviderContext,
  plugin: FeatureHost,
): string | null {
  const providerId = getTabProviderId(tab, plugin);
  if (tab.lifecycleState === 'blank') {
    return normalizeProviderModelSelection(providerId, plugin.settings, tab.draftModel)
      ?? tab.service?.getAuxiliaryModel?.()
      ?? tab.draftModel
      ?? null;
  }

  const conversation = getTabConversation(tab, plugin);
  if (conversation) {
    return resolveConversationModel(plugin.settings, providerId, conversation).model;
  }

  return tab.service?.getAuxiliaryModel?.() ?? null;
}
