// CloudFront Function, viewer-request.
//
// Two jobs:
//  1. Canonical host. www.huseynov.net 301s to the apex, so the site has one
//     address rather than two that serve identical content.
//  2. Extensionless URLs. The build emits /404.html style files and the S3
//     REST origin has no directory index, so /community must be rewritten to
//     /community.html or the origin returns AccessDenied.
function handler(event) {
  var request = event.request;
  var headers = request.headers;
  var host = headers.host && headers.host.value ? headers.host.value : '';

  if (host === 'www.huseynov.net') {
    var qs = '';
    if (request.querystring) {
      var parts = [];
      for (var k in request.querystring) {
        var v = request.querystring[k];
        parts.push(v.value ? k + '=' + v.value : k);
      }
      if (parts.length) qs = '?' + parts.join('&');
    }
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: { value: 'https://huseynov.net' + request.uri + qs },
        'cache-control': { value: 'max-age=3600' }
      }
    };
  }

  var uri = request.uri;

  // Trailing slash: /about/ -> /about.html (root stays as the default object).
  if (uri.length > 1 && uri.endsWith('/')) {
    uri = uri.slice(0, -1);
  }

  // Extensionless: /about -> /about.html. Anything with a dot in the last
  // segment is treated as a real file and passed through untouched.
  var lastSegment = uri.slice(uri.lastIndexOf('/') + 1);
  if (uri !== '/' && lastSegment.indexOf('.') === -1) {
    uri = uri + '.html';
  }

  request.uri = uri;
  return request;
}
