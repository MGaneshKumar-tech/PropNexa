import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv() {
  const envPath = path.resolve(__dirname, '../.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    }
  }
}

loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('====================================================');
console.log('PROPNEXA LIVE SUPABASE DATABASE & RPC AUDIT');
console.log('====================================================');
console.log('Supabase URL:', supabaseUrl);
console.log('Anon Key Present:', Boolean(supabaseAnonKey));
console.log('Service Role Key Present:', Boolean(supabaseServiceKey));
console.log('----------------------------------------------------');

const client = createClient(supabaseUrl, supabaseAnonKey);

async function runAudit() {
  const results = {
    migration06_applied: false,
    columns: {},
    rpcs: {},
    demo_properties: {},
    rls: {},
    transparency_test: {}
  };

  // 1. Audit properties columns
  console.log('\n[1] Checking properties table columns (show_offers_and_interests, is_demo)...');
  try {
    const { data, error } = await client
      .from('properties')
      .select('id, title, city, show_offers_and_interests, is_demo')
      .limit(5);

    if (error) {
      console.log('❌ Error querying properties columns:', error.message);
      results.columns.properties = { success: false, error: error.message };
    } else {
      console.log('✅ properties columns (show_offers_and_interests, is_demo) exist and queryable.');
      results.columns.properties = { success: true, sample_count: data?.length };
    }
  } catch (err) {
    console.log('❌ properties query exception:', err.message);
    results.columns.properties = { success: false, error: err.message };
  }

  // 2. Audit offers table columns
  console.log('\n[2] Checking offers table column (is_anonymous_consented)...');
  try {
    const { data, error } = await client
      .from('offers')
      .select('id, is_anonymous_consented')
      .limit(5);

    if (error) {
      console.log('❌ Error querying offers columns:', error.message);
      results.columns.offers = { success: false, error: error.message };
    } else {
      console.log('✅ offers column (is_anonymous_consented) exists and queryable.');
      results.columns.offers = { success: true, count: data?.length };
    }
  } catch (err) {
    console.log('❌ offers query exception:', err.message);
    results.columns.offers = { success: false, error: err.message };
  }

  // 3. Audit RPC get_public_property_transparency
  console.log('\n[3] Checking get_public_property_transparency RPC...');
  try {
    // Pick first property
    const { data: propList } = await client.from('properties').select('id, title, show_offers_and_interests').limit(1);
    if (propList && propList.length > 0) {
      const prop = propList[0];
      const { data: rpcRes, error: rpcErr } = await client.rpc('get_public_property_transparency', {
        p_property_id: prop.id
      });
      if (rpcErr) {
        console.log('❌ get_public_property_transparency RPC returned error:', rpcErr.message);
        results.rpcs.get_public_property_transparency = { success: false, error: rpcErr.message };
      } else {
        console.log('✅ get_public_property_transparency RPC executed successfully:', JSON.stringify(rpcRes));
        results.rpcs.get_public_property_transparency = { success: true, response: rpcRes };
      }
    } else {
      console.log('⚠️ No properties found in DB to test RPC.');
      results.rpcs.get_public_property_transparency = { success: false, error: 'No properties in DB' };
    }
  } catch (err) {
    console.log('❌ RPC exception:', err.message);
    results.rpcs.get_public_property_transparency = { success: false, error: err.message };
  }

  // 4. Audit RPC check_visit_conflict
  console.log('\n[4] Checking check_visit_conflict RPC...');
  try {
    const { data: conflictRes, error: conflictErr } = await client.rpc('check_visit_conflict', {
      p_owner_id: '00000000-0000-0000-0000-000000000000',
      p_visit_date: '2026-11-20',
      p_start_time: '10:00:00',
      p_end_time: '11:00:00'
    });
    if (conflictErr) {
      console.log('❌ check_visit_conflict RPC error:', conflictErr.message);
      results.rpcs.check_visit_conflict = { success: false, error: conflictErr.message };
    } else {
      console.log('✅ check_visit_conflict RPC executed successfully. Response:', conflictRes);
      results.rpcs.check_visit_conflict = { success: true, response: conflictRes };
    }
  } catch (err) {
    console.log('❌ check_visit_conflict exception:', err.message);
    results.rpcs.check_visit_conflict = { success: false, error: err.message };
  }

  // 5. Audit Demo Properties count
  console.log('\n[5] Auditing Demo Properties (is_demo = true)...');
  try {
    const { data: demoProps, count: demoCount, error: demoErr } = await client
      .from('properties')
      .select('id, title, city, price, transaction_type, is_demo, show_offers_and_interests', { count: 'exact' })
      .eq('is_demo', true);

    if (demoErr) {
      console.log('❌ Error querying demo properties:', demoErr.message);
      results.demo_properties = { success: false, error: demoErr.message };
    } else {
      console.log(`✅ Total Demo Properties Found: ${demoCount}`);
      results.demo_properties = {
        success: true,
        count: demoCount,
        cities: [...new Set(demoProps.map(p => p.city))],
        sample: demoProps.slice(0, 3)
      };
      console.log('Cities present:', results.demo_properties.cities.join(', '));
    }

    const { count: totalCount } = await client
      .from('properties')
      .select('*', { count: 'exact', head: true });
    console.log(`Total properties in database: ${totalCount}`);
    results.demo_properties.total_in_db = totalCount;
  } catch (err) {
    console.log('❌ demo properties audit exception:', err.message);
    results.demo_properties = { success: false, error: err.message };
  }

  // 6. Audit RLS on private tables (conversations, messages, offers)
  console.log('\n[6] Auditing RLS behavior for unauthenticated anon client...');
  try {
    // Unauthenticated user querying conversations
    const { data: convData, error: convErr } = await client.from('conversations').select('*');
    console.log(`Anonymous conversations query: ${convData?.length ?? 0} rows returned. (Expected: 0 or RLS denied)`);
    results.rls.conversations_anon = { rows: convData?.length, error: convErr?.message };

    // Unauthenticated user querying messages
    const { data: msgData, error: msgErr } = await client.from('messages').select('*');
    console.log(`Anonymous messages query: ${msgData?.length ?? 0} rows returned. (Expected: 0 or RLS denied)`);
    results.rls.messages_anon = { rows: msgData?.length, error: msgErr?.message };

    // Unauthenticated user querying offers
    const { data: offData, error: offErr } = await client.from('offers').select('*');
    console.log(`Anonymous offers query: ${offData?.length ?? 0} rows returned. (Expected: 0 or RLS denied)`);
    results.rls.offers_anon = { rows: offData?.length, error: offErr?.message };
  } catch (err) {
    console.log('❌ RLS test exception:', err.message);
  }

  // Summary calculation
  const propColOk = results.columns.properties?.success === true;
  const offColOk = results.columns.offers?.success === true;
  const rpcOk = results.rpcs.get_public_property_transparency?.success === true;
  results.migration06_applied = propColOk && offColOk && rpcOk;

  console.log('\n====================================================');
  console.log(`OVERALL MIGRATION 06 STATUS: ${results.migration06_applied ? 'APPLIED ✅' : 'NOT APPLIED / PARTIAL ❌'}`);
  console.log('====================================================');
  console.log(JSON.stringify(results, null, 2));
}

runAudit().catch(console.error);

