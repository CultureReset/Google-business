'use client';
import { settings } from '@gbp/core';
import { ToggleRow } from '@/components/dashboard/action-controls';
import { setNotificationPreference } from '../settings-actions';

interface Preference { kind: string; channel: string; is_enabled: boolean }

/**
 * What reaches you, and where. Anything with no stored row is on by default,
 * which matches how the notifications are actually generated.
 */
export function NotificationPreferences({
  locationId, preferences,
}: {
  locationId: string; preferences: Preference[];
}) {
  const value = (kind: string, channel: string) =>
    preferences.find((p) => p.kind === kind && p.channel === channel)?.is_enabled ?? true;

  return (
    <div className="scroll-x">
      <table className="w-full min-w-max text-sm">
        <thead>
          <tr className="border-b border-[var(--color-line)]">
            <th scope="col" className="py-2 pr-6 text-left font-semibold">Tell me about</th>
            {settings.CHANNELS.map((c) => (
              <th key={c} scope="col" className="px-4 py-2 text-center font-semibold">
                {settings.CHANNEL_LABEL[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {settings.NOTIFIABLE_KINDS.map((kind) => (
            <tr key={kind} className="border-b border-[var(--color-line)] last:border-0">
              <th scope="row" className="py-1 pr-6 text-left font-normal">
                {settings.NOTIFICATION_KIND_LABEL[kind]}
              </th>
              {settings.CHANNELS.map((channel) => (
                <td key={channel} className="px-4 py-1 text-center">
                  <ToggleRow
                    label=""
                    srLabel={`${settings.NOTIFICATION_KIND_LABEL[kind]} by ${settings.CHANNEL_LABEL[channel]}`}
                    checked={value(kind, channel)}
                    run={(next) => setNotificationPreference(locationId, kind, channel, next)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
