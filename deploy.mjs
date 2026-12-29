import { Client } from 'basic-ftp';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.deploy' });

async function deploy() {
  const client = new Client();
  client.ftp.verbose = true;

  try {
    await client.access({
      host: process.env.FTP_HOST,
      user: process.env.FTP_USER,
      password: process.env.FTP_PASS,
      secure: false, // stavi true ako tvoj hosting koristi eksplicitni FTPS
    });

    console.log('Povezan na cPanel FTP. Brisem stare fajlove (osim .htaccess i .well-known)...');
    const list = await client.list();
    for (const item of list) {
      if (['.htaccess', '.well-known', 'cgi-bin', '.', '..'].includes(item.name)) {
        continue;
      }
      if (item.isDirectory) {
        await client.removeDir(item.name);
      } else {
        await client.remove(item.name);
      }
    }

    console.log('Uploadujem novi build iz dist/muftijstvo-sandzacko-maps/browser...');
    await client.uploadFromDir('dist/muftijstvo-sandzacko-maps/browser');
    console.log('Deploy uspesno zavrsen!');
  } catch (err) {
    console.error('Greska pri deployu:', err);
    process.exit(1);
  } finally {
    client.close();
  }
}

deploy();
