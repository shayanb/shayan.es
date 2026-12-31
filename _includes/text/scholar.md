{%- assign pubs = site.data.index.publications | sort: 'year' | reverse -%}
{% if site.data.scholar.citations %}Google Scholar citations: {{ site.data.scholar.citations }} ([profile](https://scholar.google.com/citations?user={{ site.owner.google_scholar }})). ORCID: [{{ site.owner.orcid }}](https://orcid.org/{{ site.owner.orcid }}).{% endif %}

### Publications

{% for p in pubs -%}
- **{{ p.name | strip_html }}** ({{ p.year }}). {% if p.authors %}{{ p.authors | join: ', ' }}. {% endif %}{% if p.published %}{{ p.published | strip_html | strip }}. {% endif %}{% if p.local_pdf %}[PDF]({{ site.url }}{{ p.local_pdf }}){% endif %}{% if p.paper and p.paper != '' %}, [publisher page]({{ p.paper }}){% endif %}{% if p.github and p.github != '' %}, [code]({{ p.github }}){% endif %}{% if p.descr %}
  {{ p.descr | strip_html | normalize_whitespace | truncate: 600 }}{% endif %}
{% endfor %}

### Awards

{% for a in site.data.index.awards -%}
- **{{ a.name }}** ({{ a.date }}), {{ a.issuer }}
{% endfor %}

### Peer review

{% for r in site.data.index.reviews -%}
- {{ r.job | strip }}, [{{ r.name }}]({{ r.link }}) ({{ r.date }})
{% endfor %}
