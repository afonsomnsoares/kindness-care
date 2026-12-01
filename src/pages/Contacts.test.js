import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { ToastProvider } from '../components/Toast';
// Inicializa o i18next e fixa o idioma em PT (ver nota em App.test.js).
import i18n from '../i18n/i18n';
import Contacts from './Contacts';

i18n.changeLanguage('pt');

// Testes de fumo (smoke tests) para o formulário de contacto:
// - validação HTML5 dos campos obrigatórios bloqueia o envio;
// - um envio válido chama a função serverless /api/contact com os dados certos.

function renderContacts() {
  return render(
    <MemoryRouter>
      <HelmetProvider>
        <ToastProvider>
          <Contacts />
        </ToastProvider>
      </HelmetProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  global.fetch = jest.fn(() =>
    Promise.resolve({ json: () => Promise.resolve({ success: true }) })
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('não envia o formulário se os campos obrigatórios estiverem vazios', async () => {
  renderContacts();

  await userEvent.click(screen.getByRole('button', { name: /enviar mensagem/i }));

  expect(global.fetch).not.toHaveBeenCalled();
});

test('envia o formulário para /api/contact quando os campos obrigatórios estão preenchidos', async () => {
  // O anti-spam time-trap exige >= 3000ms entre a montagem e o envio
  // (ver src/hooks/useAntiSpam.js). Controlamos o tempo via Date.now
  // em vez de esperar 3s reais ou usar fake timers (que colidem com
  // os timers internos do userEvent).
  let now = 1_700_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);

  renderContacts();

  await userEvent.type(screen.getByLabelText(/nome completo/i), 'Maria Silva');
  await userEvent.type(screen.getByLabelText(/^email/i), 'maria@example.com');
  await userEvent.type(screen.getByLabelText(/^telefone/i), '+351 912 345 678');
  await userEvent.selectOptions(screen.getByLabelText(/assunto/i), 'enfermagem');
  await userEvent.type(screen.getByLabelText(/mensagem/i), 'Gostaria de mais informações.');
  await userEvent.click(screen.getByRole('checkbox'));

  now += 3100;
  fireEvent.click(screen.getByRole('button', { name: /enviar mensagem/i }));

  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe('/api/contact');
  const body = JSON.parse(options.body);
  expect(body).toMatchObject({
    consent: true,
    website: '',
    lang: 'pt',
    nome: 'Maria Silva',
    email: 'maria@example.com',
    telefone: '+351 912 345 678',
    assunto: 'enfermagem',
    mensagem: 'Gostaria de mais informações.',
    privacy: true,
  });
});

test('não envia o formulário se for submetido demasiado depressa', async () => {
  let now = 1_700_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);

  renderContacts();

  await userEvent.type(screen.getByLabelText(/nome completo/i), 'Maria Silva');
  await userEvent.type(screen.getByLabelText(/^email/i), 'maria@example.com');
  await userEvent.type(screen.getByLabelText(/^telefone/i), '+351 912 345 678');
  await userEvent.selectOptions(screen.getByLabelText(/assunto/i), 'enfermagem');
  await userEvent.type(screen.getByLabelText(/mensagem/i), 'Gostaria de mais informações.');
  await userEvent.click(screen.getByRole('checkbox'));

  // Ainda dentro da janela do time-trap (< 3s)
  now += 500;
  fireEvent.click(screen.getByRole('button', { name: /enviar mensagem/i }));

  await waitFor(() =>
    expect(screen.getByText(/aguarde um momento e tente novamente/i)).toBeInTheDocument()
  );
  expect(global.fetch).not.toHaveBeenCalled();
});

test('não envia o formulário se o campo honeypot estiver preenchido (bot)', async () => {
  let now = 1_700_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);

  renderContacts();

  await userEvent.type(screen.getByLabelText(/nome completo/i), 'Bot Falso');
  await userEvent.type(screen.getByLabelText(/^email/i), 'bot@example.com');
  await userEvent.type(screen.getByLabelText(/^telefone/i), '+351 912 345 678');
  await userEvent.selectOptions(screen.getByLabelText(/assunto/i), 'outro');
  await userEvent.type(screen.getByLabelText(/mensagem/i), 'mensagem automática');

  // O honeypot está escondido de utilizadores reais (CSS) mas continua
  // acessível a bots que preenchem todos os inputs do formulário.
  fireEvent.change(screen.getByLabelText(/não preencha este campo/i), {
    target: { value: 'preenchido-por-um-bot' },
  });

  now += 3100;
  fireEvent.click(screen.getByRole('button', { name: /enviar mensagem/i }));

  await waitFor(() =>
    expect(screen.getByRole('button', { name: /enviar mensagem/i })).toBeEnabled()
  );
  expect(global.fetch).not.toHaveBeenCalled();
});
