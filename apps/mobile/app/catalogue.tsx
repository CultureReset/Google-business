import { useCallback, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { commerce, formatPrice, formatPriceRange } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, Section } from '@/components/material';
import { Chip, EmptyState } from '@/components/ui';

/**
 * Products, services and the menu share one screen: on a phone these are
 * reference lists you check, not things you restructure. Editing prices and
 * rearranging collections belongs on the web, and saying so is better than
 * shipping a cramped editor nobody uses.
 */
export default function Catalogue() {
  const t = useTheme();
  const { current } = useSession();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const type = kind === 'services' ? 'services' : kind === 'menu' ? 'menu' : 'products';

  const [products, setProducts] = useState<Awaited<ReturnType<typeof commerce.listProducts>>>([]);
  const [services, setServices] = useState<Awaited<ReturnType<typeof commerce.listServices>>>([]);
  const [menu, setMenu] = useState<Awaited<ReturnType<typeof commerce.getMenu>>>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      if (type === 'products') setProducts(await commerce.listProducts(supabase, current.id));
      if (type === 'services') setServices(await commerce.listServices(supabase, current.id));
      if (type === 'menu') setMenu(await commerce.getMenu(supabase, current.id));
    } finally {
      setLoading(false);
    }
  }, [current?.id, type]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const title = type === 'products' ? 'Products' : type === 'services' ? 'Services' : 'Menu';

  if (loading) {
    return <View style={{ flex: 1 }}><AppBar title={title} onBack={() => router.back()} /><Loading /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title={title} subtitle={current?.name} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      >
        {type === 'products' ? (
          products.length === 0 ? (
            <EmptyState title="No products yet" description="Add what you sell on the web dashboard." />
          ) : (
            <Section title={`${products.length} products`}>
              {products.map((p) => (
                <Row
                  key={p.id}
                  title={p.name}
                  subtitle={p.description ?? undefined}
                  value={formatPriceRange(p.price_type, p.price_cents, p.price_max_cents, p.currency)}
                />
              ))}
            </Section>
          )
        ) : null}

        {type === 'services' ? (
          services.length === 0 ? (
            <EmptyState title="No services yet" description="List what you do on the web dashboard." />
          ) : (
            <Section title={`${services.length} services`}>
              {services.map((s) => (
                <Row
                  key={s.id}
                  title={s.name}
                  subtitle={[s.description, s.duration_minutes ? `${s.duration_minutes} min` : null].filter(Boolean).join(' · ')}
                  value={formatPriceRange(s.price_type, s.price_cents, s.price_max_cents, s.currency)}
                  badge={s.is_bookable ? 'Bookable' : undefined}
                />
              ))}
            </Section>
          )
        ) : null}

        {type === 'menu' ? (
          !menu ? (
            <EmptyState title="No menu yet" description="Menus are available for food categories, and are built on the web." />
          ) : (
            menu.menu_sections
              .slice()
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((section) => (
                <Section key={section.id} title={section.name}>
                  {section.menu_items.length === 0 ? (
                    <View style={{ padding: 16 }}>
                      <Text style={{ color: t.ink3, fontSize: 14 }}>Nothing in this section yet.</Text>
                    </View>
                  ) : (
                    section.menu_items
                      .slice()
                      .sort((a, b) => a.sort_order - b.sort_order)
                      .map((item) => (
                        <Row
                          key={item.id}
                          title={item.name}
                          subtitle={item.description ?? undefined}
                          value={formatPrice(item.price_cents, item.currency)}
                          tags={item.dietary.map((d) => commerce.DIETARY_LABEL[d] ?? d)}
                        />
                      ))
                  )}
                </Section>
              ))
          )
        ) : null}

        <View style={{ padding: 16 }}>
          <Text style={{ color: t.ink3, fontSize: 13, lineHeight: 19 }}>
            Adding and pricing items is on the web dashboard — there is a lot of typing involved, and
            it is far quicker with a keyboard.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Row({
  title, subtitle, value, badge, tags,
}: {
  title: string; subtitle?: string; value?: string; badge?: string; tags?: string[];
}) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: t.ink, fontSize: 15, fontWeight: '500' }}>{title}</Text>
          {badge ? <Chip tone="accent">{badge}</Chip> : null}
        </View>
        {subtitle ? <Text style={{ color: t.ink3, fontSize: 13, marginTop: 2 }}>{subtitle}</Text> : null}
        {tags && tags.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
            {tags.map((tag) => <Chip key={tag}>{tag}</Chip>)}
          </View>
        ) : null}
      </View>
      {value ? <Text style={{ color: t.ink, fontSize: 14, fontWeight: '700' }}>{value}</Text> : null}
    </View>
  );
}
