/*
 * Copyright 2021 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { renderInTestApp } from '@backstage/test-utils';
import { RealLogViewer } from './RealLogViewer';
// eslint-disable-next-line @backstage/no-undeclared-imports
import copyToClipboard from 'copy-to-clipboard';

// Used by useCopyToClipboard
jest.mock('copy-to-clipboard', () => ({
  __esModule: true,
  default: jest.fn(),
}));

// The <AutoSizer> inside <LogViewer> needs mocking to render in jsdom
jest.mock('react-virtualized-auto-sizer', () => ({
  __esModule: true,
  default: (props: {
    children: (size: { width: number; height: number }) => ReactNode;
  }) => <>{props.children({ width: 400, height: 200 })}</>,
}));

const testText = `Some Log Line
Derp
Foo

Foo Foo
Wat`;

describe('RealLogViewer', () => {
  it('should render text with search and filtering and copying', async () => {
    const rendered = await renderInTestApp(<RealLogViewer text={testText} />);
    expect(rendered.getByText('Derp')).toBeInTheDocument();
    expect(rendered.getByText('Foo Foo')).toBeInTheDocument();

    await userEvent.tab();
    await userEvent.keyboard('Foo');
    expect(rendered.getByText('1/3')).toBeInTheDocument();
    await userEvent.keyboard('{enter}');
    expect(rendered.getByText('2/3')).toBeInTheDocument();
    await userEvent.keyboard('{enter}');
    expect(rendered.getByText('3/3')).toBeInTheDocument();
    await userEvent.keyboard('{enter}');
    expect(rendered.getByText('1/3')).toBeInTheDocument();
    await userEvent.keyboard('{shift>}{enter}{/shift}');
    expect(rendered.getByText('3/3')).toBeInTheDocument();

    expect(rendered.getByText('Some Log Line')).toBeInTheDocument();
    await userEvent.keyboard('{meta>}{enter}{/meta}');
    expect(rendered.queryByText('Some Log Line')).not.toBeInTheDocument();
    await userEvent.keyboard('{meta>}{enter}{/meta}');
    expect(rendered.getByText('Some Log Line')).toBeInTheDocument();

    // Tab down to line #2 and click
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.click(document.activeElement!);
    await userEvent.click(rendered.getByTestId('copy-button'));

    expect(copyToClipboard).toHaveBeenCalledWith('Derp');
  });

  it.each([
    ['without text wrap', false],
    ['with text wrap', true],
  ])(
    'should preserve row DOM nodes across parent rerenders %s',
    async (_name, textWrap) => {
      const text = `first
second
third`;
      const rendered = await renderInTestApp(
        <RealLogViewer text={text} textWrap={textWrap} />,
      );

      const secondNode = rendered.getByText('second');

      const range = document.createRange();
      range.selectNodeContents(secondNode);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      expect(selection.toString()).toBe('second');

      // Parent rerender with unchanged log text must not remount row DOM nodes,
      // or the browser native selection would be cleared.
      rendered.rerender(<RealLogViewer text={text} textWrap={textWrap} />);
      expect(rendered.getByText('second')).toBe(secondNode);
      expect(selection.toString()).toBe('second');
    },
  );

  it('should render download button when showDownloadButton is true', async () => {
    const onDownloadLog = jest.fn();
    const rendered = await renderInTestApp(
      <RealLogViewer
        text={testText}
        showDownloadButton
        onDownloadLog={onDownloadLog}
      />,
    );

    const downloadButton = rendered.getByRole('button', { name: /download/i });
    expect(downloadButton).toBeInTheDocument();

    await userEvent.click(downloadButton);
    expect(onDownloadLog).toHaveBeenCalledTimes(1);
  });

  it('should render copy button and show copy confirmation', async () => {
    const onCopyLog = jest.fn();
    const rendered = await renderInTestApp(
      <RealLogViewer text={testText} onCopyLog={onCopyLog} />,
    );

    const copyButton = rendered.getByRole('button', {
      name: /copy logs to clipboard/i,
    });
    await userEvent.click(copyButton);

    expect(onCopyLog).toHaveBeenCalledTimes(1);
    expect(
      await rendered.findByText('Lines copied to clipboard'),
    ).toBeInTheDocument();
  });

  it('should not show copy confirmation when copying fails', async () => {
    const onCopyLog = jest.fn().mockRejectedValue(new Error('Copy failed'));
    const rendered = await renderInTestApp(
      <RealLogViewer text={testText} onCopyLog={onCopyLog} />,
    );

    await userEvent.click(
      rendered.getByRole('button', { name: /copy logs to clipboard/i }),
    );

    expect(onCopyLog).toHaveBeenCalledTimes(1);
    expect(
      rendered.queryByText('Lines copied to clipboard'),
    ).not.toBeInTheDocument();
  });

  it('should not render download button when showDownloadButton is false', async () => {
    const rendered = await renderInTestApp(
      <RealLogViewer text={testText} showDownloadButton={false} />,
    );

    const downloadButton = rendered.queryByRole('button', {
      name: /download/i,
    });
    expect(downloadButton).not.toBeInTheDocument();
  });

  it('should not render download button by default', async () => {
    const rendered = await renderInTestApp(<RealLogViewer text={testText} />);

    const downloadButton = rendered.queryByRole('button', {
      name: /download/i,
    });
    expect(downloadButton).not.toBeInTheDocument();
  });
});
