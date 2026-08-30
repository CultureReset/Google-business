import { useCallback, useState } from 'react';
import { View, Text, FlatList, Image, RefreshControl, Alert, Dimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { media as mediaApi, formatCount, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Fab, Snackbar, BottomSheet, ListRow, Loading, Touchable, useConfirm } from '@/components/material';
import { Chip, EmptyState } from '@/components/ui';

type Media = Awaited<ReturnType<typeof mediaApi.listMedia>>[number];

const COLUMNS = 3;

/**
 * Photos, and the reason the phone app exists: the camera is in your hand while
 * you are standing in the business. Taking a photo and having it live is two
 * taps here and a whole workflow on a desktop.
 */
export default function Photos() {
  const t = useTheme();
  const { current, session } = useSession();
  const { confirm, element: confirmSheet } = useConfirm();
  const [items, setItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetFor, setSheetFor] = useState<Media | null>(null);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const size = (Dimensions.get('window').width - 8) / COLUMNS - 4;

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      setItems(await mediaApi.listMedia(supabase, current.id));
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function pick(from: 'camera' | 'library') {
    setAdding(false);
    const permission = from === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage(from === 'camera' ? 'Camera access is off in Settings.' : 'Photo access is off in Settings.');
      return;
    }

    const result = from === 'camera'
      ? await ImagePicker.launchCameraAsync({ quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.85, allowsMultipleSelection: true });

    if (result.canceled || !current) return;
    setBusy(true);
    try {
      for (const asset of result.assets) {
        const form = new FormData();
        form.append('location_id', current.id);
        form.append('category', 'additional');
        form.append('source', 'owner');
        if (asset.width) form.append('width', String(asset.width));
        if (asset.height) form.append('height', String(asset.height));
        // React Native's FormData takes a descriptor rather than a File.
        form.append('file', {
          uri: asset.uri,
          name: asset.fileName ?? `photo-${Date.now()}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
        } as unknown as Blob);

        const response = await fetch(`${process.env.EXPO_PUBLIC_WEB_URL ?? 'http://127.0.0.1:3000'}/api/media/upload`, {
          method: 'POST',
          body: form,
          headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? 'Upload failed.');
        }
      }
      setMessage(result.assets.length === 1 ? 'Photo added.' : `${result.assets.length} photos added.`);
      void load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not upload that.');
    } finally {
      setBusy(false);
    }
  }

  async function act(fn: () => Promise<void>, done: string) {
    setSheetFor(null);
    try {
      await fn();
      setMessage(done);
      void load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    }
  }

  if (loading && items.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        <AppBar title="Photos" onBack={() => router.back()} />
        <Loading />
      </View>
    );
  }

  const fromCustomers = items.filter((m) => m.source === 'customer').length;

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar
        title="Photos"
        subtitle={`${formatCount(items.length)} total · ${formatCount(fromCustomers)} from customers`}
        onBack={() => router.back()}
      />

      <FlatList
        data={items}
        keyExtractor={(m) => m.id}
        numColumns={COLUMNS}
        contentContainerStyle={{ padding: 4, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
        ListEmptyComponent={
          <EmptyState title="No photos yet" description="Listings with photos get noticeably more clicks." />
        }
        renderItem={({ item }) => (
          <Touchable onPress={() => setSheetFor(item)} accessibilityLabel={item.caption ?? 'Photo'} style={{ margin: 2 }}>
            <View>
              <Image
                source={{ uri: absolute(item.thumbnail_url ?? item.url) }}
                style={{ width: size, height: size, borderRadius: 8, backgroundColor: t.surface3 }}
              />
              {item.is_cover || item.is_logo || item.source === 'customer' ? (
                <View style={{ position: 'absolute', left: 4, top: 4 }}>
                  <Chip tone={item.source === 'customer' ? 'default' : 'accent'}>
                    {item.is_cover ? 'Cover' : item.is_logo ? 'Logo' : 'Customer'}
                  </Chip>
                </View>
              ) : null}
            </View>
          </Touchable>
        )}
      />

      <Fab label={busy ? 'Uploading…' : 'Add'} icon="＋" onPress={() => (busy ? undefined : setAdding(true))} />

      <BottomSheet visible={adding} title="Add a photo" onClose={() => setAdding(false)}>
        <ListRow title="Take a photo" subtitle="Use the camera now" onPress={() => void pick('camera')} />
        <ListRow title="Choose from your phone" subtitle="Pick one or several" onPress={() => void pick('library')} />
      </BottomSheet>

      <BottomSheet visible={!!sheetFor} title={sheetFor?.caption ?? 'Photo'} onClose={() => setSheetFor(null)}>
        {sheetFor ? (
          <>
            <Image
              source={{ uri: absolute(sheetFor.url) }}
              style={{ width: '100%', height: 200, borderRadius: 12, backgroundColor: t.surface3, marginBottom: 12 }}
              resizeMode="cover"
            />
            <Text style={{ color: t.ink3, fontSize: 13, marginBottom: 8 }}>
              {mediaApi.MEDIA_CATEGORY_LABEL[sheetFor.category]} · {timeAgo(sheetFor.created_at)} ·{' '}
              {formatCount(sheetFor.view_count)} views
            </Text>
            {!sheetFor.is_cover ? (
              <ListRow title="Make this the cover" onPress={() => void act(() => mediaApi.setCover(supabase, current!.id, sheetFor.id), 'Cover updated.')} />
            ) : null}
            {!sheetFor.is_logo ? (
              <ListRow title="Make this the logo" onPress={() => void act(() => mediaApi.setLogo(supabase, current!.id, sheetFor.id), 'Logo updated.')} />
            ) : null}
            {sheetFor.source === 'customer' && sheetFor.moderation === 'pending' ? (
              <ListRow title="Approve this customer photo" onPress={() => void act(() => mediaApi.moderateMedia(supabase, sheetFor.id, true), 'Approved.')} />
            ) : null}
            <ListRow
              title="Delete"
              danger
              onPress={() => {
                const target = sheetFor;
                setSheetFor(null);
                confirm('Delete this photo?', () => void act(() => mediaApi.deleteMedia(supabase, target.id), 'Deleted.'), 'It disappears from your profile.');
              }}
            />
          </>
        ) : null}
      </BottomSheet>

      {confirmSheet}
      <Snackbar message={message} onDismiss={() => setMessage(null)} />
    </View>
  );
}

/** Demo media uses app-relative URLs; the phone needs an absolute one. */
function absolute(url: string) {
  if (/^https?:\/\//.test(url)) return url;
  return `${process.env.EXPO_PUBLIC_WEB_URL ?? 'http://127.0.0.1:3000'}${url}`;
}
