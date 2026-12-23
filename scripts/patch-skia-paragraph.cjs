// Skia m154 extendedVisit omits the sliced run offset from its UTF-8 clusters.
// Expose the regular painted-blob visitor, whose glyphs/positions/clusters agree.
// No shaping, font data or existing Skia host methods are changed.
// Upstream: google/skia chrome/m154, modules/skparagraph/src/ParagraphImpl.cpp.

const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');

const root = resolve(dirname(process.argv[1]), '..');
const directory = resolve(root, 'node_modules/@shopify/react-native-skia');
const header = resolve(directory, 'cpp/api/JsiSkParagraph.h');
const ORIGINAL_SHA256 = '6edf33ee4ae322320dbff3f9b607e53cbf57be4949f00143315c3c7a2da80c5d';
const methodAnchor = '  JSI_HOST_FUNCTION(extendedVisit) {';
const registrationAnchor = '    installHostMethod(runtime, prototype, "extendedVisit",';

const method = `  // Regular visitor: preserve the painted glyph/cluster slice on wrapped lines.
  JSI_HOST_FUNCTION(visitGlyphs) {
    auto visitorObject = getArgumentAsFunction(runtime, arguments, count, 0);
    auto visitor = visitorObject.asFunction(runtime);
    auto context = getContext();
    getObject()->visit(
        [&runtime, &visitor, &context](
            int lineNumber, const para::Paragraph::VisitorInfo *info) {
          if (info == nullptr) {
            visitor.call(runtime, static_cast<double>(lineNumber),
                         jsi::Value::null());
            return;
          }
          auto value = jsi::Object(runtime);
          value.setProperty(runtime, "font",
                            makeJsiObject(runtime, std::make_shared<JsiSkFont>(
                                                       context, info->font)));
          auto origin = jsi::Object(runtime);
          origin.setProperty(runtime, "x", static_cast<double>(info->origin.x()));
          origin.setProperty(runtime, "y", static_cast<double>(info->origin.y()));
          value.setProperty(runtime, "origin", origin);
          const auto size = info->count;
          auto glyphs = jsi::Array(runtime, size);
          auto positions = jsi::Array(runtime, size);
          auto utf8Starts = jsi::Array(runtime, size);
          for (int i = 0; i < size; ++i) {
            glyphs.setValueAtIndex(runtime, i, static_cast<double>(info->glyphs[i]));
            auto point = jsi::Object(runtime);
            point.setProperty(runtime, "x", static_cast<double>(info->positions[i].x()));
            point.setProperty(runtime, "y", static_cast<double>(info->positions[i].y()));
            positions.setValueAtIndex(runtime, i, point);
            utf8Starts.setValueAtIndex(runtime, i,
                                      static_cast<double>(info->utf8Starts[i]));
          }
          value.setProperty(runtime, "glyphs", glyphs);
          value.setProperty(runtime, "positions", positions);
          value.setProperty(runtime, "utf8Starts", utf8Starts);
          value.setProperty(runtime, "flags", static_cast<double>(info->flags));
          visitor.call(runtime, static_cast<double>(lineNumber), value);
        });
    return jsi::Value::undefined();
  }

`;
const registration = `    installHostMethod(runtime, prototype, "visitGlyphs",
                      &JsiSkParagraph::visitGlyphs);
`;
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function main() {
  const version = JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8')).version;
  const milestone = readFileSync(resolve(directory, 'cpp/skia/include/core/SkMilestone.h'), 'utf8');
  if (version !== '2.14.0' || !/^#define SK_MILESTONE 154$/m.test(milestone))
    throw new Error('Review the paragraph visitor patch for this RN-Skia/Skia version.');
  const source = readFileSync(header, 'utf8');
  const restored = source.replace(method, '').replace(registration, '');
  if (sha256(restored) !== ORIGINAL_SHA256)
    throw new Error('Unknown RN-Skia paragraph wrapper; inspect before applying the local patch.');
  const patched = restored
    .replace(methodAnchor, method + methodAnchor)
    .replace(registrationAnchor, registration + registrationAnchor);
  if (process.argv.includes('--check')) {
    if (source !== patched)
      throw new Error(
        'The native paragraph visitor patch is missing. Run npm install before building.',
      );
  } else if (source !== patched) writeFileSync(header, patched);
  console.log('RN-Skia painted glyph visitor: ready');
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
